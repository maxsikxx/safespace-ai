import asyncio
import hashlib
import hmac
import ipaddress
import json
import secrets
import socket
import time
from datetime import UTC, datetime, timedelta
from typing import Annotated, Literal
from urllib.parse import urlsplit
from uuid import UUID, uuid4

from pydantic import Field
from sqlalchemy import delete, select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.ai.schemas import StrictModel
from app.core.errors import ServiceError
from app.models.assistance import AssistanceRecord

DISABLED = "Өтініш маманға жіберілген жоқ. Қазіргі уақытта көмек көрсету ұйымымен тікелей байланыс жүйесі қосылмаған."


class AssistanceInput(StrictModel):
    category: Literal["psychologist", "social", "cyberbullying", "safety", "other"]
    description: Annotated[str, Field(min_length=10, max_length=3000)]
    requested_help: Annotated[str, Field(min_length=2, max_length=300)]
    consent: Literal[True]
    idempotency_key: Annotated[str, Field(pattern=r"^[A-Za-z0-9_-]{32,128}$")]


class StatusInput(StrictModel):
    token: Annotated[str, Field(pattern=r"^[a-f0-9]{64}$")]


class CallbackInput(StrictModel):
    request_id: UUID
    status: Literal["accepted", "closed"]


async def pinned_destination(url, allowed_host):
    u = urlsplit(url)
    if (
        u.scheme != "https"
        or u.hostname != allowed_host
        or u.port not in (None, 443)
        or u.username
        or u.query
    ):
        raise ServiceError("DELIVERY_CONFIGURATION", "Өтінішті жіберу қызметі қолжетімсіз.")
    addresses = await asyncio.get_running_loop().getaddrinfo(
        u.hostname, 443, type=socket.SOCK_STREAM
    )
    ips = {a[4][0] for a in addresses}
    if not ips or any(not ipaddress.ip_address(ip).is_global for ip in ips):
        raise ServiceError("DELIVERY_CONFIGURATION", "Өтінішті жіберу қызметі қолжетімсіз.")
    ip = sorted(ips)[0]
    host = f"[{ip}]" if ":" in ip else ip
    return f"https://{host}{u.path or '/'}", u.hostname


class AssistanceService:
    def __init__(self, settings, engine, client, redis):
        self.s, self.engine, self.client, self.redis = settings, engine, client, redis

    def digest(self, value, secret=None):
        return hmac.new(
            (secret or self.s.assistance_token_secret.get_secret_value()).encode(),
            value.encode(),
            hashlib.sha256,
        ).hexdigest()

    def purge_expired(self):
        with Session(self.engine) as db:
            count = db.execute(
                delete(AssistanceRecord).where(AssistanceRecord.expires_at < datetime.now(UTC))
            ).rowcount
            db.commit()
            return count

    def prepare(self, request):
        now = datetime.now(UTC)
        key_hash = self.digest("key:" + request.idempotency_key)
        token = self.digest("token:" + request.idempotency_key)
        fingerprint = self.digest(
            json.dumps(request.model_dump(exclude={"idempotency_key"}), sort_keys=True)
        )
        with Session(self.engine) as db:
            db.execute(delete(AssistanceRecord).where(AssistanceRecord.expires_at < now))
            db.commit()
            row = db.scalar(select(AssistanceRecord).where(AssistanceRecord.key_hash == key_hash))
            if row:
                if row.fingerprint != fingerprint:
                    raise ServiceError(
                        "IDEMPOTENCY_CONFLICT",
                        "Бұл өтініш кілті басқа мәтінге тиесілі. Жаңа өтініш бастаңыз.",
                        409,
                    )
                return row.id, token, row.status, False
            row = AssistanceRecord(
                id=str(uuid4()),
                key_hash=key_hash,
                token_hash=self.digest(token),
                fingerprint=fingerprint,
                status="pending",
                created_at=now,
                expires_at=now + timedelta(days=self.s.assistance_retention_days),
            )
            db.add(row)
            try:
                db.commit()
            except IntegrityError:
                db.rollback()
                return self.prepare(request)
            return row.id, token, row.status, True

    def set_status(self, request_id, status, previous):
        with Session(self.engine) as db:
            changed = db.execute(
                update(AssistanceRecord)
                .where(
                    AssistanceRecord.id == request_id,
                    AssistanceRecord.status.in_(previous),
                    AssistanceRecord.expires_at > datetime.now(UTC),
                )
                .values(status=status)
            ).rowcount
            db.commit()
            return changed

    async def submit(self, request):
        if not self.s.assistance_enabled:
            raise ServiceError("ASSISTANCE_DISABLED", DISABLED)
        request_id, token, status, fresh = await asyncio.to_thread(self.prepare, request)
        if fresh:
            body = json.dumps(
                {"request_id": request_id, **request.model_dump(exclude={"idempotency_key"})},
                ensure_ascii=False,
                separators=(",", ":"),
            ).encode()
            timestamp = str(int(time.time()))
            nonce = secrets.token_hex(16)
            signature = hmac.new(
                self.s.assistance_webhook_secret.get_secret_value().encode(),
                timestamp.encode() + b"." + nonce.encode() + b"." + body,
                hashlib.sha256,
            ).hexdigest()
            try:
                url, host = await pinned_destination(
                    self.s.assistance_webhook_url, self.s.assistance_allowed_host
                )
                async with self.client.stream(
                    "POST",
                    url,
                    content=body,
                    headers={
                        "Host": host,
                        "Content-Type": "application/json",
                        "X-Timestamp": timestamp,
                        "X-Nonce": nonce,
                        "X-Signature": signature,
                        "Idempotency-Key": request_id,
                    },
                    extensions={"sni_hostname": host},
                    timeout=15,
                ) as response:
                    data = bytearray()
                    async for chunk in response.aiter_bytes():
                        data.extend(chunk)
                        if len(data) > 8192:
                            raise ValueError("Oversized receipt")
                    receipt = json.loads(data)
                    status = (
                        "delivered"
                        if response.status_code in {200, 201}
                        and receipt.get("received") is True
                        and receipt.get("request_id") == request_id
                        else "failed"
                    )
            except Exception:
                # A timeout can mean unknown delivery. Never retry automatically.
                status = "failed"
            await asyncio.to_thread(self.set_status, request_id, status, ["pending"])
        current = await asyncio.to_thread(self.lookup, token)
        return {"reference": request_id, "token": token, **current}

    def lookup(self, token):
        with Session(self.engine) as db:
            row = db.scalar(
                select(AssistanceRecord).where(
                    AssistanceRecord.token_hash == self.digest(token),
                    AssistanceRecord.expires_at > datetime.now(UTC),
                )
            )
            if not row:
                raise ServiceError(
                    "REQUEST_NOT_FOUND", "Өтініш табылмады немесе сақтау мерзімі аяқталды.", 404
                )
            return {"status": row.status, "expires_at": row.expires_at.isoformat()}

    async def callback(self, body, headers):
        timestamp, nonce, signature = (
            headers.get(k, "") for k in ("x-timestamp", "x-nonce", "x-signature")
        )
        try:
            if abs(time.time() - int(timestamp)) > 300 or not 16 <= len(nonce) <= 128:
                raise ValueError("Expired")
            expected = hmac.new(
                self.s.assistance_webhook_secret.get_secret_value().encode(),
                timestamp.encode() + b"." + nonce.encode() + b"." + body,
                hashlib.sha256,
            ).hexdigest()
            if not hmac.compare_digest(expected, signature):
                raise ValueError("Signature")
            parsed = CallbackInput.model_validate_json(body)
        except ValueError as exc:
            raise ServiceError("CALLBACK_UNAUTHORIZED", "Рұқсат жоқ.", 401) from exc
        if not await self.redis.set("callback:" + self.digest(nonce), "1", ex=600, nx=True):
            raise ServiceError("CALLBACK_REPLAY", "Қайталанған сұрау.", 409)
        previous = (
            ["pending", "delivered", "failed"] if parsed.status == "accepted" else ["accepted"]
        )
        changed = await asyncio.to_thread(
            self.set_status, str(parsed.request_id), parsed.status, previous
        )
        if not changed:
            raise ServiceError("STATUS_CONFLICT", "Өтініш күйін өзгерту мүмкін болмады.", 409)
        return {"updated": True}
