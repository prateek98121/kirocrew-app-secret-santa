import asyncio
import sys
from pathlib import Path
from types import SimpleNamespace

import pytest
from aiohttp import web
from aiohttp.test_utils import TestClient, TestServer

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from backend import routes, santa  # noqa: E402


@pytest.fixture(autouse=True)
def fast_kdf(monkeypatch):
    monkeypatch.setattr(santa, "PBKDF2_ITERATIONS", 1000)


def _app(ctx):
    app = web.Application()
    for route in routes.register_routes(ctx):
        async def handler(request, _h=route.handler):
            return await _h(request, ctx)
        app.router.add_route(route.method, "/api/apps/secret-santa" + route.path, handler)
    return app


async def _flow(tmp_path, owner=True):
    async def require_owner(request, operation):
        return None if owner else web.json_response({"code": "owner_only"}, status=403)

    ctx = SimpleNamespace(data_dir=tmp_path, require_owner=require_owner)
    client = TestClient(TestServer(_app(ctx)))
    await client.start_server()
    try:
        base = "/api/apps/secret-santa"
        r = await client.post(f"{base}/groups", json={"name": "Family", "budget": "$30"})
        if not owner:
            return r.status, None
        gid = (await r.json())["group"]["id"]
        words = {}
        for name in ["Ana", "Ben", "Cy"]:
            out = await (await client.post(f"{base}/groups/{gid}/people", json={"name": name})).json()
            words[name] = (out["participantId"], out["secretWord"])
        r = await client.post(f"{base}/groups/{gid}/draw")
        assert r.status == 200
        detail = await (await client.get(f"{base}/groups/{gid}")).json()
        assert "pairs" not in detail["group"]
        pid, word = words["Ana"]
        bad = await client.post(f"{base}/groups/{gid}/reveal", json={"participantId": pid, "secretWord": "x"})
        assert bad.status == 403
        ok = await client.post(f"{base}/groups/{gid}/reveal", json={"participantId": pid, "secretWord": word})
        body = await ok.json()
        return ok.status, body
    finally:
        await client.close()


def test_full_flow_over_http(tmp_path):
    status, body = asyncio.run(_flow(tmp_path))
    assert status == 200
    assert body["ok"] is True
    assert body["giftee"]["name"] in {"Ben", "Cy"}


def test_writes_are_owner_gated(tmp_path):
    status, _ = asyncio.run(_flow(tmp_path, owner=False))
    assert status == 403
