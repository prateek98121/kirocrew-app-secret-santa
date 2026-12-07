import json
import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from backend import santa  # noqa: E402
from backend.santa import SantaError, SantaStore, draw  # noqa: E402


@pytest.fixture(autouse=True)
def fast_kdf(monkeypatch):
    monkeypatch.setattr(santa, "PBKDF2_ITERATIONS", 1000)


@pytest.fixture
def store(tmp_path):
    return SantaStore(tmp_path)


def _group_with(store, names):
    gid = store.create_group({"name": "Office", "budget": "$25", "date": "2026-12-18"})["id"]
    words = {}
    for name in names:
        out = store.add_participant(gid, {"name": name, "wishlist": f"{name} likes socks"})
        words[name] = (out["participantId"], out["secretWord"])
    return gid, words


def test_draw_is_a_permutation_without_self_or_excluded():
    ids = [str(i) for i in range(12)]
    excl = {frozenset(("0", "1")), frozenset(("2", "3"))}
    for _ in range(50):
        pairs = draw(ids, excl)
        assert sorted(pairs) == sorted(ids)
        assert sorted(pairs.values()) == sorted(ids)
        for giver, receiver in pairs.items():
            assert giver != receiver
            assert frozenset((giver, receiver)) not in excl


def test_impossible_draw_is_reported():
    ids = ["a", "b", "c"]
    excl = {frozenset(("a", "b")), frozenset(("a", "c"))}
    with pytest.raises(SantaError) as err:
        draw(ids, excl)
    assert err.value.code == "draw_impossible"


def test_public_views_never_leak_pairs_or_verifiers(store):
    gid, _ = _group_with(store, ["Ana", "Ben", "Cy", "Dee"])
    store.run_draw(gid)
    text = json.dumps(store.get_group(gid)) + json.dumps(store.list_groups())
    assert "pairs" not in text and "verifier" not in text and "salt" not in text
    assert "socks" not in text


def test_reveal_needs_the_right_word(store):
    gid, words = _group_with(store, ["Ana", "Ben", "Cy"])
    store.run_draw(gid)
    pid, word = words["Ana"]
    with pytest.raises(SantaError) as err:
        store.reveal(gid, pid, "wrong-word-0000")
    assert err.value.code == "wrong_word"
    out = store.reveal(gid, pid, word.upper().replace("-", " "))
    assert out["giftee"]["name"] in {"Ben", "Cy"}
    assert out["giftee"]["wishlist"].endswith("likes socks")
    assert store.get_group(gid)["participants"][0]["revealed"] is True


def test_lockout_after_repeated_wrong_words(store):
    gid, words = _group_with(store, ["Ana", "Ben", "Cy"])
    store.run_draw(gid)
    pid, word = words["Ana"]
    for _ in range(santa.FAILED_ATTEMPT_LIMIT):
        with pytest.raises(SantaError):
            store.reveal(gid, pid, "nope")
    with pytest.raises(SantaError) as err:
        store.reveal(gid, pid, word)
    assert err.value.code == "locked"


def test_reissued_word_is_counted_and_old_word_stops_working(store):
    gid, words = _group_with(store, ["Ana", "Ben", "Cy"])
    store.run_draw(gid)
    pid, old = words["Ben"]
    new = store.reissue_word(gid, pid)["secretWord"]
    with pytest.raises(SantaError):
        store.reveal(gid, pid, old)
    assert store.reveal(gid, pid, new)["you"]["name"] == "Ben"
    ben = [p for p in store.get_group(gid)["participants"] if p["name"] == "Ben"][0]
    assert ben["reissued"] == 1


def test_group_is_locked_after_draw_and_undo_reopens(store):
    gid, _ = _group_with(store, ["Ana", "Ben", "Cy"])
    with pytest.raises(SantaError):
        store.run_draw(store.create_group({"name": "Tiny"})["id"])
    store.run_draw(gid)
    with pytest.raises(SantaError) as err:
        store.add_participant(gid, {"name": "Late"})
    assert err.value.code == "already_drawn"
    store.undo_draw(gid)
    store.add_participant(gid, {"name": "Late"})
    assert store.get_group(gid)["status"] == "open"


def test_wishlist_update_needs_word(store):
    gid, words = _group_with(store, ["Ana", "Ben", "Cy"])
    pid, word = words["Cy"]
    store.set_wishlist(gid, pid, word, "A good book")
    assert store.my_wishlist(gid, pid, word)["wishlist"] == "A good book"
    with pytest.raises(SantaError):
        store.set_wishlist(gid, pid, "bad", "hack")


def test_validation(store):
    with pytest.raises(SantaError):
        store.create_group({"name": ""})
    with pytest.raises(SantaError):
        store.create_group({"name": "X", "date": "next friday"})
    gid, _ = _group_with(store, ["Ana"])
    with pytest.raises(SantaError) as err:
        store.add_participant(gid, {"name": "ana"})
    assert err.value.code == "duplicate"


def test_exclusions_are_dropped_with_the_person(store):
    gid, words = _group_with(store, ["Ana", "Ben", "Cy", "Dee"])
    store.add_exclusion(gid, words["Ana"][0], words["Ben"][0])
    assert len(store.get_group(gid)["exclusions"]) == 1
    store.remove_participant(gid, words["Ben"][0])
    assert store.get_group(gid)["exclusions"] == []
