import hashlib
import hmac
import ipaddress
import time
from uuid import uuid4

from starlette.responses import JSONResponse

from app.core.i18n import error_message


class SecurityMiddleware:
    def __init__(self, app, settings, state):
        self.app, self.s, self.state = app, settings, state
        self.windows = {}

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http":
            return await self.app(scope, receive, send)
        request_id = str(uuid4())
        scope.setdefault("state", {})["request_id"] = request_id
        response_started = False

        async def secure_send(message):
            nonlocal response_started
            if message["type"] == "http.response.start":
                response_started = True
                message.setdefault("headers", []).extend(
                    [
                        (b"x-request-id", request_id.encode()),
                        (b"cache-control", b"no-store"),
                        (b"x-content-type-options", b"nosniff"),
                        (b"x-frame-options", b"DENY"),
                        (b"referrer-policy", b"no-referrer"),
                        (b"permissions-policy", b"camera=(), microphone=(), geolocation=()"),
                        (
                            b"content-security-policy",
                            b"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'",
                        ),
                    ]
                )
            await send(message)

        async def reject(code, message, status):
            response = JSONResponse(
                {
                    "success": False,
                    "error": {
                        "code": code,
                        "message_kk": message,
                        "message": error_message(
                            code,
                            message,
                            "ru"
                            if dict(scope["headers"]).get(b"accept-language", b"").startswith(b"ru")
                            else "kk",
                        ),
                    },
                    "request_id": request_id,
                },
                status_code=status,
            )
            await response(scope, receive, secure_send)

        headers = dict(scope["headers"])
        if not scope["path"].startswith("/api/"):
            return await self.app(scope, receive, secure_send)
        if scope["method"] == "POST":
            origin = headers.get(b"origin", b"").decode()
            if origin and origin not in [x.strip() for x in self.s.allowed_origins.split(",")]:
                return await reject("ORIGIN_DENIED", "Бұл сұрауға рұқсат жоқ.", 403)
            if headers.get(b"content-type", b"").split(b";")[0] != b"application/json":
                return await reject("CONTENT_TYPE", "Сұрау пішімі дұрыс емес.", 415)
        if not scope["path"].startswith("/api/v1/health/"):
            ip = (scope.get("client") or ("unknown",))[0]
            # Only Nginx on the fixed internal address may supply the client address.
            if ip == "172.30.0.10":
                ip = headers.get(b"x-real-ip", b"unknown").decode()
            elif self.s.trust_railway_proxy:
                # Enable only on Railway's HTTPS service domain; no public TCP proxy.
                # Railway's edge supplies X-Real-IP (not a user-selected XFF chain).
                try:
                    ip = str(ipaddress.ip_address(headers.get(b"x-real-ip", b"").decode()))
                except ValueError:
                    pass
            minute = int(time.time() // 60)
            group = "ai" if scope["path"] in {"/api/v1/analysis", "/api/v1/chat"} else "general"
            key = hmac.new(
                self.s.rate_limit_secret.get_secret_value().encode(),
                f"{ip}:{minute}:{group}".encode(),
                hashlib.sha256,
            ).hexdigest()
            limit = self.s.rate_ai_per_minute if group == "ai" else self.s.rate_general_per_minute
            try:
                redis = getattr(self.state, "redis", None)
                if redis:
                    count = await redis.eval(
                        "local n=redis.call('INCR',KEYS[1]); if n==1 then redis.call('EXPIRE',KEYS[1],120) end; return n",
                        1,
                        "rate:" + key,
                    )
                else:
                    self.windows = {k: v for k, v in self.windows.items() if v[1] == minute}
                    if len(self.windows) > 10000:
                        return await reject(
                            "RATE_LIMIT", "Қызмет жүктемесі жоғары. Кейінірек көріңіз.", 429
                        )
                    count = self.windows.get(key, (0, minute))[0] + 1
                    self.windows[key] = (count, minute)
                if count > limit:
                    return await reject(
                        "RATE_LIMIT", "Сұраулар саны шектен асты. Бір минуттан кейін көріңіз.", 429
                    )
            except Exception:
                return await reject("SERVICE_UNAVAILABLE", "Қызмет уақытша қолжетімсіз.", 503)
        body = bytearray()
        while True:
            event = await receive()
            if event["type"] == "http.disconnect":
                return
            body.extend(event.get("body", b""))
            if len(body) > self.s.max_body_bytes:
                return await reject("BODY_TOO_LARGE", "Сұрау көлемі тым үлкен.", 413)
            if not event.get("more_body", False):
                break
        delivered = False

        async def replay():
            nonlocal delivered
            if not delivered:
                delivered = True
                return {"type": "http.request", "body": bytes(body), "more_body": False}
            return await receive()

        try:
            await self.app(scope, replay, secure_send)
        except Exception:
            if not response_started:
                await reject("INTERNAL_ERROR", "Қызмет уақытша қолжетімсіз.", 503)
