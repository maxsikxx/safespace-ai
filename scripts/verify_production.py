"""Run via stdin inside the backend image on the Compose internal network.

Uses isolated production settings and real Redis; no provider or recipient calls.
"""
import asyncio
import os
import secrets

import httpx
from pydantic import ValidationError

from app.core.config import Settings
from app.main import create_app


async def main():
    assert os.getuid() == 10001, "Backend must run as the unprivileged app user"
    settings = Settings(
        _env_file=None,
        app_env="production",
        public_app_url="https://safespace.example",
        allowed_origins="https://safespace.example",
        redis_url="redis://redis:6379/0",
        rate_limit_secret=secrets.token_hex(32),
        ai_provider="disabled",
        assistance_mode="disabled",
    )
    app = create_app(settings)
    async with app.router.lifespan_context(app):
        async with httpx.AsyncClient(
            transport=httpx.ASGITransport(app=app), base_url="http://backend"
        ) as client:
            ready = await client.get("/api/v1/health/ready")
            assert ready.status_code == 200 and ready.json()["success"], ready.status_code
            for route in ("/api/docs", "/api/openapi.json"):
                assert (await client.get(route)).status_code == 404, route
            public = (await client.get("/api/v1/config/public")).json()["data"]
            assert public["ai_enabled"] is False
    try:
        Settings(_env_file=None, app_env="production")
    except ValidationError:
        pass
    else:
        raise AssertionError("Insecure production configuration was accepted")
    print("PASS: production settings, real Redis readiness, hidden API docs, UID 10001, insecure configuration rejection")


asyncio.run(main())
