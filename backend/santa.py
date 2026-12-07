"""Secret Santa core: groups, secret words, the draw and the reveal.

Pure Python with no Kiro Crew imports, so the tests drive it directly.

The privacy model is the one a hat on the table gives you, written down:

* Each participant gets a secret word once, when they join. The app keeps only a
  salted PBKDF2 verifier of it.
* Nobody sees who drew whom in the app. The only way to read a pairing is to type
  the giver's secret word.
* The pairings themselves sit in the app's local data file on the organizer's
  machine. Someone who opens that file can read them. The app does not pretend
  otherwise; the README says so too.
* Issuing a new word for someone (they forgot theirs) is allowed, but it is
  counted and shown to the whole group, so a peek is never silent.
"""

from __future__ import annotations

import hashlib
import hmac
import json
import os
import secrets
import tempfile
import threading
import time
import uuid
from dataclasses import dataclass
from datetime import date
from pathlib import Path
from typing import Any

PBKDF2_ITERATIONS = 200_000
MAX_NAME = 60
MAX_WISHLIST = 2000
MAX_NOTES = 1000
MAX_PARTICIPANTS = 200
MAX_GROUPS = 100
MIN_DRAW = 3
FAILED_ATTEMPT_LIMIT = 5
LOCKOUT_SECONDS = 60

_WORDS_A = [
    "cocoa", "frosty", "jolly", "merry", "snowy", "tinsel", "velvet", "cozy",
    "sparkly", "twinkly", "minty", "gingery", "starry", "candied", "fuzzy",
    "glowing", "toasty", "silver", "golden", "crimson", "evergreen", "nutmeg",
    "maple", "peppermint", "sugarplum", "wintry", "plaid", "woolly", "crispy",
    "honeyed", "cinnamon", "pine",
]
_WORDS_B = [
    "reindeer", "sleigh", "mitten", "snowman", "lantern", "stocking", "cookie",
    "chimney", "candle", "sweater", "acorn", "owl", "penguin", "fox", "otter",
    "bell", "wreath", "ribbon", "pinecone", "teacup", "muffin", "scarf",
    "snowflake", "igloo", "walrus", "badger", "comet", "parcel", "yeti",
    "pudding", "sprout", "robin",
]


class SantaError(Exception):
    """A request the core refuses, with a stable code and a plain message."""

    def __init__(self, code: str, message: str, status: int = 400) -> None:
        super().__init__(message)
        self.code = code
        self.message = message
        self.status = status


# --------------------------------------------------------------------------
# Secret words
# --------------------------------------------------------------------------


def new_secret_word() -> str:
    """A word a person can read aloud and type: ``jolly-otter-4821``."""
    return "-".join(
        [secrets.choice(_WORDS_A), secrets.choice(_WORDS_B), f"{secrets.randbelow(10_000):04d}"]
    )


def normalize_word(word: str) -> str:
    return "-".join(part for part in word.strip().lower().replace(" ", "-").split("-") if part)


def _verifier(word: str, salt: bytes) -> bytes:
    return hashlib.pbkdf2_hmac("sha256", normalize_word(word).encode(), salt, PBKDF2_ITERATIONS)


def make_verifier(word: str) -> dict[str, str]:
    salt = secrets.token_bytes(16)
    return {"salt": salt.hex(), "verifier": _verifier(word, salt).hex()}


def check_word(word: str, record: dict[str, Any]) -> bool:
    try:
        salt = bytes.fromhex(record["salt"])
        expected = bytes.fromhex(record["verifier"])
    except (KeyError, TypeError, ValueError):
        return False
    return hmac.compare_digest(_verifier(word, salt), expected)


# --------------------------------------------------------------------------
# The draw
# --------------------------------------------------------------------------


def draw(ids: list[str], exclusions: set[frozenset[str]], rng: secrets.SystemRandom | None = None) -> dict[str, str]:
    """Assign each giver one receiver: nobody draws themselves or an excluded person.

    Randomized backtracking, so it finds a valid draw whenever one exists and says
    so plainly when the exclusions rule every draw out.
    """
    rng = rng or secrets.SystemRandom()
    givers = list(ids)
    rng.shuffle(givers)
    # Most constrained givers first keeps the search short.
    givers.sort(key=lambda g: sum(1 for e in exclusions if g in e), reverse=True)
    allowed = {
        g: [r for r in ids if r != g and frozenset((g, r)) not in exclusions] for g in givers
    }
    result: dict[str, str] = {}
    taken: set[str] = set()
    budget = [200_000]

    def place(i: int) -> bool:
        if i == len(givers):
            return True
        budget[0] -= 1
        if budget[0] < 0:
            return False
        giver = givers[i]
        options = [r for r in allowed[giver] if r not in taken]
        rng.shuffle(options)
        for receiver in options:
            result[giver] = receiver
            taken.add(receiver)
            if place(i + 1):
                return True
            taken.discard(receiver)
            del result[giver]
        return False

    if not place(0):
        raise SantaError(
            "draw_impossible",
            "No draw fits these exclusions. Remove an exclusion or add a person, then draw again.",
            409,
        )
    return result


# --------------------------------------------------------------------------
# Validation helpers
# --------------------------------------------------------------------------


def _text(value: Any, field: str, limit: int, *, required: bool = False) -> str:
    if value is None:
        value = ""
    if not isinstance(value, str):
        raise SantaError("bad_input", f"{field} must be text.")
    value = value.strip()
    if required and not value:
        raise SantaError("bad_input", f"{field} is required.")
    if len(value) > limit:
        raise SantaError("bad_input", f"{field} is longer than {limit} characters.")
    return value


def _date(value: Any) -> str:
    text = _text(value, "Exchange date", 10)
    if not text:
        return ""
    try:
        date.fromisoformat(text)
    except ValueError as exc:
        raise SantaError("bad_input", "Exchange date must look like 2026-12-18.") from exc
    return text


def _now() -> float:
    return time.time()


# --------------------------------------------------------------------------
# Store
# --------------------------------------------------------------------------


@dataclass
class _Attempts:
    failures: int = 0
    locked_until: float = 0.0


class SantaStore:
    """All groups, kept in one JSON file under the app's data directory."""

    def __init__(self, data_dir: Path) -> None:
        self.path = Path(data_dir) / "groups.json"
        self._lock = threading.RLock()
        self._attempts: dict[tuple[str, str], _Attempts] = {}

    # ---- persistence -----------------------------------------------------

    def _load(self) -> dict[str, Any]:
        try:
            raw = json.loads(self.path.read_text(encoding="utf-8"))
        except FileNotFoundError:
            return {"version": 1, "groups": {}}
        except (OSError, ValueError) as exc:
            raise SantaError("store_unreadable", f"The Secret Santa data file could not be read: {exc}", 500) from exc
        if not isinstance(raw, dict) or not isinstance(raw.get("groups"), dict):
            return {"version": 1, "groups": {}}
        return raw

    def _save(self, state: dict[str, Any]) -> None:
        self.path.parent.mkdir(parents=True, exist_ok=True)
        fd, tmp = tempfile.mkstemp(prefix=".groups-", suffix=".json", dir=str(self.path.parent))
        try:
            with os.fdopen(fd, "w", encoding="utf-8") as fh:
                json.dump(state, fh, indent=1, sort_keys=True)
            try:
                os.chmod(tmp, 0o600)
            except OSError:
                pass
            os.replace(tmp, self.path)
        except BaseException:
            try:
                os.unlink(tmp)
            except OSError:
                pass
            raise

    def _group(self, state: dict[str, Any], gid: str) -> dict[str, Any]:
        group = state["groups"].get(gid) if isinstance(gid, str) else None
        if not isinstance(group, dict):
            raise SantaError("not_found", "That group does not exist.", 404)
        return group

    @staticmethod
    def _participant(group: dict[str, Any], pid: Any) -> dict[str, Any]:
        for person in group["participants"]:
            if person["id"] == pid:
                return person
        raise SantaError("not_found", "That person is not in this group.", 404)

    # ---- public views (never include pairings or verifiers) --------------

    @staticmethod
    def public_group(group: dict[str, Any]) -> dict[str, Any]:
        return {
            "id": group["id"],
            "name": group["name"],
            "budget": group.get("budget", ""),
            "date": group.get("date", ""),
            "notes": group.get("notes", ""),
            "status": group["status"],
            "createdAt": group["createdAt"],
            "drawnAt": group.get("drawnAt"),
            "participants": [
                {
                    "id": p["id"],
                    "name": p["name"],
                    "hasWishlist": bool(p.get("wishlist")),
                    "reissued": int(p.get("reissued", 0)),
                    "revealed": bool(p.get("revealedAt")),
                }
                for p in group["participants"]
            ],
            "exclusions": [list(pair) for pair in group.get("exclusions", [])],
        }

    @staticmethod
    def summary(group: dict[str, Any]) -> dict[str, Any]:
        return {
            "id": group["id"],
            "name": group["name"],
            "status": group["status"],
            "date": group.get("date", ""),
            "budget": group.get("budget", ""),
            "count": len(group["participants"]),
            "revealed": sum(1 for p in group["participants"] if p.get("revealedAt")),
        }

    # ---- groups ----------------------------------------------------------

    def list_groups(self) -> list[dict[str, Any]]:
        with self._lock:
            groups = list(self._load()["groups"].values())
        groups.sort(key=lambda g: g.get("createdAt", 0), reverse=True)
        return [self.summary(g) for g in groups]

    def get_group(self, gid: str) -> dict[str, Any]:
        with self._lock:
            return self.public_group(self._group(self._load(), gid))

    def create_group(self, body: dict[str, Any]) -> dict[str, Any]:
        name = _text(body.get("name"), "Group name", MAX_NAME, required=True)
        group = {
            "id": uuid.uuid4().hex[:12],
            "name": name,
            "budget": _text(body.get("budget"), "Budget", 40),
            "date": _date(body.get("date")),
            "notes": _text(body.get("notes"), "Notes", MAX_NOTES),
            "status": "open",
            "createdAt": _now(),
            "drawnAt": None,
            "participants": [],
            "exclusions": [],
            "pairs": {},
        }
        with self._lock:
            state = self._load()
            if len(state["groups"]) >= MAX_GROUPS:
                raise SantaError("too_many", f"You can keep up to {MAX_GROUPS} groups. Delete an old one first.")
            state["groups"][group["id"]] = group
            self._save(state)
        return self.public_group(group)

    def update_group(self, gid: str, body: dict[str, Any]) -> dict[str, Any]:
        with self._lock:
            state = self._load()
            group = self._group(state, gid)
            if "name" in body:
                group["name"] = _text(body["name"], "Group name", MAX_NAME, required=True)
            if "budget" in body:
                group["budget"] = _text(body["budget"], "Budget", 40)
            if "date" in body:
                group["date"] = _date(body["date"])
            if "notes" in body:
                group["notes"] = _text(body["notes"], "Notes", MAX_NOTES)
            self._save(state)
            return self.public_group(group)

    def delete_group(self, gid: str) -> None:
        with self._lock:
            state = self._load()
            self._group(state, gid)
            del state["groups"][gid]
            self._save(state)

    # ---- people ----------------------------------------------------------

    def add_participant(self, gid: str, body: dict[str, Any]) -> dict[str, Any]:
        name = _text(body.get("name"), "Name", MAX_NAME, required=True)
        wishlist = _text(body.get("wishlist"), "Wishlist", MAX_WISHLIST)
        word = new_secret_word()
        record = make_verifier(word)
        with self._lock:
            state = self._load()
            group = self._group(state, gid)
            if group["status"] != "open":
                raise SantaError("already_drawn", "Names are already drawn. Undo the draw to add someone.", 409)
            if len(group["participants"]) >= MAX_PARTICIPANTS:
                raise SantaError("too_many", f"A group holds up to {MAX_PARTICIPANTS} people.")
            if any(p["name"].casefold() == name.casefold() for p in group["participants"]):
                raise SantaError(
                    "duplicate", f"{name} is already in this group. Add a last initial to tell them apart.", 409
                )
            person = {
                "id": uuid.uuid4().hex[:10],
                "name": name,
                "wishlist": wishlist,
                "joinedAt": _now(),
                "reissued": 0,
                "revealedAt": None,
                **record,
            }
            group["participants"].append(person)
            self._save(state)
            return {"group": self.public_group(group), "participantId": person["id"], "secretWord": word}

    def remove_participant(self, gid: str, pid: str) -> dict[str, Any]:
        with self._lock:
            state = self._load()
            group = self._group(state, gid)
            if group["status"] != "open":
                raise SantaError("already_drawn", "Names are already drawn. Undo the draw to remove someone.", 409)
            self._participant(group, pid)
            group["participants"] = [p for p in group["participants"] if p["id"] != pid]
            group["exclusions"] = [pair for pair in group["exclusions"] if pid not in pair]
            self._save(state)
            return self.public_group(group)

    def reissue_word(self, gid: str, pid: str) -> dict[str, Any]:
        word = new_secret_word()
        record = make_verifier(word)
        with self._lock:
            state = self._load()
            group = self._group(state, gid)
            person = self._participant(group, pid)
            person.update(record)
            person["reissued"] = int(person.get("reissued", 0)) + 1
            self._attempts.pop((gid, pid), None)
            self._save(state)
            return {"group": self.public_group(group), "participantId": pid, "secretWord": word}

    # ---- exclusions ------------------------------------------------------

    def add_exclusion(self, gid: str, a: Any, b: Any) -> dict[str, Any]:
        with self._lock:
            state = self._load()
            group = self._group(state, gid)
            if group["status"] != "open":
                raise SantaError("already_drawn", "Names are already drawn. Undo the draw to change exclusions.", 409)
            self._participant(group, a)
            self._participant(group, b)
            if a == b:
                raise SantaError("bad_input", "Pick two different people.")
            pair = sorted([a, b])
            if pair not in group["exclusions"]:
                group["exclusions"].append(pair)
            self._save(state)
            return self.public_group(group)

    def remove_exclusion(self, gid: str, a: str, b: str) -> dict[str, Any]:
        with self._lock:
            state = self._load()
            group = self._group(state, gid)
            if group["status"] != "open":
                raise SantaError("already_drawn", "Names are already drawn. Undo the draw to change exclusions.", 409)
            pair = sorted([a, b])
            group["exclusions"] = [p for p in group["exclusions"] if p != pair]
            self._save(state)
            return self.public_group(group)

    # ---- draw ------------------------------------------------------------

    def run_draw(self, gid: str) -> dict[str, Any]:
        with self._lock:
            state = self._load()
            group = self._group(state, gid)
            if group["status"] != "open":
                raise SantaError("already_drawn", "Names are already drawn.", 409)
            ids = [p["id"] for p in group["participants"]]
            if len(ids) < MIN_DRAW:
                raise SantaError("too_few", f"Add at least {MIN_DRAW} people before drawing names.")
            exclusions = {frozenset(pair) for pair in group["exclusions"]}
            group["pairs"] = draw(ids, exclusions)
            group["status"] = "drawn"
            group["drawnAt"] = _now()
            for person in group["participants"]:
                person["revealedAt"] = None
            self._save(state)
            return self.public_group(group)

    def undo_draw(self, gid: str) -> dict[str, Any]:
        with self._lock:
            state = self._load()
            group = self._group(state, gid)
            group["pairs"] = {}
            group["status"] = "open"
            group["drawnAt"] = None
            for person in group["participants"]:
                person["revealedAt"] = None
            self._save(state)
            return self.public_group(group)

    # ---- secret-word actions --------------------------------------------

    def _authenticate(self, group: dict[str, Any], pid: Any, word: Any) -> dict[str, Any]:
        if not isinstance(word, str) or not word.strip():
            raise SantaError("bad_input", "Type your secret word.")
        person = self._participant(group, pid)
        key = (group["id"], person["id"])
        attempts = self._attempts.setdefault(key, _Attempts())
        now = _now()
        if attempts.locked_until > now:
            wait = int(attempts.locked_until - now) + 1
            raise SantaError("locked", f"Too many wrong words. Try again in {wait} seconds.", 429)
        if not check_word(word, person):
            attempts.failures += 1
            if attempts.failures >= FAILED_ATTEMPT_LIMIT:
                attempts.failures = 0
                attempts.locked_until = now + LOCKOUT_SECONDS
            raise SantaError("wrong_word", "That secret word does not match.", 403)
        self._attempts.pop(key, None)
        return person

    def reveal(self, gid: str, pid: Any, word: Any) -> dict[str, Any]:
        with self._lock:
            state = self._load()
            group = self._group(state, gid)
            person = self._authenticate(group, pid, word)
            if group["status"] != "drawn":
                raise SantaError("not_drawn", "Names are not drawn yet. Check back after the organizer draws.", 409)
            receiver_id = group["pairs"].get(person["id"])
            receiver = self._participant(group, receiver_id)
            if not person.get("revealedAt"):
                person["revealedAt"] = _now()
                self._save(state)
            return {
                "you": {"id": person["id"], "name": person["name"], "wishlist": person.get("wishlist", "")},
                "giftee": {"name": receiver["name"], "wishlist": receiver.get("wishlist", "")},
                "group": {
                    "name": group["name"],
                    "budget": group.get("budget", ""),
                    "date": group.get("date", ""),
                    "notes": group.get("notes", ""),
                },
            }

    def my_wishlist(self, gid: str, pid: Any, word: Any) -> dict[str, Any]:
        with self._lock:
            group = self._group(self._load(), gid)
            person = self._authenticate(group, pid, word)
            return {"name": person["name"], "wishlist": person.get("wishlist", "")}

    def set_wishlist(self, gid: str, pid: Any, word: Any, wishlist: Any) -> dict[str, Any]:
        text = _text(wishlist, "Wishlist", MAX_WISHLIST)
        with self._lock:
            state = self._load()
            group = self._group(state, gid)
            person = self._authenticate(group, pid, word)
            person["wishlist"] = text
            self._save(state)
            return {"name": person["name"], "wishlist": text}
