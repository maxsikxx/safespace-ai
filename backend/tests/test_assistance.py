import hashlib
import hmac
import json
import time
from types import SimpleNamespace

import httpx
import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import Session

from app.core.errors import ServiceError
from app.models.assistance import AssistanceRecord, Base
from app.services.assistance import AssistanceInput, AssistanceService, pinned_destination


class Secret:
    def get_secret_value(self):
        return "s" * 64


class FakeRedis:
    def __init__(self):
        self.keys = set()

    async def set(self, key, *args, **kwargs):
        if key in self.keys:
            return False
        self.keys.add(key)
        return True


@pytest.fixture
def service(tmp_path):
    engine = create_engine(
        "sqlite:///" + str(tmp_path / "test.db"), connect_args={"check_same_thread": False}
    )
    Base.metadata.create_all(engine)
    settings = SimpleNamespace(
        assistance_enabled=True,
        assistance_token_secret=Secret(),
        assistance_webhook_secret=Secret(),
        assistance_retention_days=30,
        assistance_webhook_url="https://recipient.example/receive",
        assistance_allowed_host="recipient.example",
    )
    return AssistanceService(settings, engine, None, FakeRedis())


def request():
    return AssistanceInput(
        category="other",
        description="Synthetic testing description",
        requested_help="Кеңес",
        consent=True,
        idempotency_key="a" * 32,
    )


async def test_delivery_failure_idempotency_and_auth(service, monkeypatch):
    async def destination(*args):
        return "https://recipient.example/receive", "recipient.example"

    monkeypatch.setattr("app.services.assistance.pinned_destination", destination)
    calls = []

    def handler(req):
        calls.append(req)
        return httpx.Response(500, json={})

    async with httpx.AsyncClient(transport=httpx.MockTransport(handler)) as client:
        service.client = client
        one = await service.submit(request())
        two = await service.submit(request())
        assert one["status"] == "failed" and one["token"] == two["token"]
        assert len(calls) == 1
        with pytest.raises(ServiceError):
            service.lookup("f" * 64)
        with Session(service.engine) as db:
            row = db.get(AssistanceRecord, one["reference"])
            assert not hasattr(row, "description")
            assert row.token_hash != one["token"]


async def test_confirmed_delivery_and_signed_callback(service, monkeypatch):
    async def destination(*args):
        return "https://recipient.example/receive", "recipient.example"

    monkeypatch.setattr("app.services.assistance.pinned_destination", destination)

    def handler(req):
        return httpx.Response(
            200, json={"received": True, "request_id": json.loads(req.content)["request_id"]}
        )

    async with httpx.AsyncClient(transport=httpx.MockTransport(handler)) as client:
        service.client = client
        receipt = await service.submit(request())
        assert receipt["status"] == "delivered"
        body = json.dumps({"request_id": receipt["reference"], "status": "accepted"}).encode()
        timestamp = str(int(time.time()))
        nonce = "a" * 32
        signature = hmac.new(
            b"s" * 64, timestamp.encode() + b"." + nonce.encode() + b"." + body, hashlib.sha256
        ).hexdigest()
        headers = {"x-timestamp": timestamp, "x-nonce": nonce, "x-signature": signature}
        await service.callback(body, headers)
        assert service.lookup(receipt["token"])["status"] == "accepted"
        with pytest.raises(ServiceError) as error:
            await service.callback(body, headers)
        assert error.value.code == "CALLBACK_REPLAY"
        headers["x-signature"] = "wrong"
        with pytest.raises(ServiceError):
            await service.callback(body, headers)


async def test_ssrf_rejected():
    for url, host in [
        ("http://example.com", "example.com"),
        ("https://127.0.0.1/x", "127.0.0.1"),
        ("https://localhost/x", "localhost"),
        ("https://wrong.example", "recipient.example"),
    ]:
        with pytest.raises(ServiceError):
            await pinned_destination(url, host)
