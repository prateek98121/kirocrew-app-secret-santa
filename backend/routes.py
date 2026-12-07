"""Secret Santa's in-gateway routes, served under ``/api/apps/secret-santa/``.

Every write passes the host's owner gate first. Reads that could expose a
pairing or a wishlist need the person's secret word, checked in ``santa.py``.
"""

from __future__ import annotations

import asyncio
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Awaitable, Callable

from aiohttp import web

from .santa import SantaError, SantaStore


@dataclass(frozen=True)
class Route:
    method: str
    path: str
    handler: Callable[..., Any]


_STORES: dict[str, SantaStore] = {}


def _store(ctx: Any) -> SantaStore:
    data_dir = Path(getattr(ctx, "data_dir"))
    key = str(data_dir)
    store = _STORES.get(key)
    if store is None:
        store = _STORES[key] = SantaStore(data_dir)
    return store


def _error(exc: SantaError) -> web.Response:
    return web.json_response({"ok": False, "code": exc.code, "error": exc.message}, status=exc.status)


async def _body(request: web.Request) -> dict[str, Any]:
    if not request.can_read_body:
        return {}
    try:
        body = await request.json()
    except ValueError as exc:
        raise SantaError("bad_input", "The request body is not valid JSON.") from exc
    if not isinstance(body, dict):
        raise SantaError("bad_input", "The request body must be a JSON object.")
    return body


async def _owner_denied(request: web.Request, ctx: Any, operation: str) -> web.Response | None:
    gate = getattr(ctx, "require_owner", None)
    if gate is None:
        return web.json_response(
            {"ok": False, "code": "owner_only", "error": "Owner authorization is unavailable on this host."},
            status=403,
        )
    return await gate(request, operation)


Handler = Callable[[web.Request, Any], Awaitable[web.Response]]


def _handler(fn: Callable[[web.Request, SantaStore, dict[str, Any]], Any], *, write: str | None = None) -> Handler:
    """Wrap a store call: owner gate for writes, JSON body, errors as JSON."""

    async def handle(request: web.Request, ctx: Any) -> web.Response:
        if write is not None:
            denied = await _owner_denied(request, ctx, write)
            if denied is not None:
                return denied
        try:
            body = await _body(request) if request.method in ("POST", "PATCH", "PUT") else {}
            result = await asyncio.to_thread(fn, request, _store(ctx), body)
        except SantaError as exc:
            return _error(exc)
        if result is None:
            return web.json_response({"ok": True})
        return web.json_response({"ok": True, **result} if isinstance(result, dict) else {"ok": True, "items": result})

    return handle


def _gid(request: web.Request) -> str:
    return request.match_info["gid"]


def register_routes(ctx: Any) -> list[Route]:
    h = _handler
    return [
        Route("GET", "/groups", h(lambda r, s, b: {"groups": s.list_groups()})),
        Route("POST", "/groups", h(lambda r, s, b: {"group": s.create_group(b)}, write="create_group")),
        Route("GET", "/groups/{gid}", h(lambda r, s, b: {"group": s.get_group(_gid(r))})),
        Route("PATCH", "/groups/{gid}", h(lambda r, s, b: {"group": s.update_group(_gid(r), b)}, write="update_group")),
        Route("DELETE", "/groups/{gid}", h(lambda r, s, b: s.delete_group(_gid(r)), write="delete_group")),
        Route(
            "POST",
            "/groups/{gid}/people",
            h(lambda r, s, b: s.add_participant(_gid(r), b), write="add_person"),
        ),
        Route(
            "DELETE",
            "/groups/{gid}/people/{pid}",
            h(lambda r, s, b: {"group": s.remove_participant(_gid(r), r.match_info["pid"])}, write="remove_person"),
        ),
        Route(
            "POST",
            "/groups/{gid}/people/{pid}/new-word",
            h(lambda r, s, b: s.reissue_word(_gid(r), r.match_info["pid"]), write="reissue_word"),
        ),
        Route(
            "POST",
            "/groups/{gid}/exclusions",
            h(lambda r, s, b: {"group": s.add_exclusion(_gid(r), b.get("a"), b.get("b"))}, write="add_exclusion"),
        ),
        Route(
            "DELETE",
            "/groups/{gid}/exclusions/{a}/{b}",
            h(
                lambda r, s, b: {"group": s.remove_exclusion(_gid(r), r.match_info["a"], r.match_info["b"])},
                write="remove_exclusion",
            ),
        ),
        Route("POST", "/groups/{gid}/draw", h(lambda r, s, b: {"group": s.run_draw(_gid(r))}, write="draw")),
        Route("POST", "/groups/{gid}/undo-draw", h(lambda r, s, b: {"group": s.undo_draw(_gid(r))}, write="undo_draw")),
        Route(
            "POST",
            "/groups/{gid}/reveal",
            h(lambda r, s, b: s.reveal(_gid(r), b.get("participantId"), b.get("secretWord")), write="reveal"),
        ),
        Route(
            "POST",
            "/groups/{gid}/my-wishlist",
            h(
                lambda r, s, b: s.my_wishlist(_gid(r), b.get("participantId"), b.get("secretWord")),
                write="read_wishlist",
            ),
        ),
        Route(
            "POST",
            "/groups/{gid}/wishlist",
            h(
                lambda r, s, b: s.set_wishlist(_gid(r), b.get("participantId"), b.get("secretWord"), b.get("wishlist")),
                write="set_wishlist",
            ),
        ),
    ]
