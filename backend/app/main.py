import asyncio
import json
import logging
from contextlib import asynccontextmanager, suppress
from pathlib import Path

import httpx
from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from redis.asyncio import from_url
from sqlalchemy import create_engine, text
from starlette.exceptions import HTTPException
from starlette.middleware.cors import CORSMiddleware
from starlette.middleware.gzip import GZipMiddleware

from app.ai.guardrails import support_fallback
from app.ai.providers.http import make_provider
from app.ai.schemas import AnalysisInput, ChatInput
from app.ai.service import AIService
from app.core.config import get_settings
from app.core.errors import ServiceError
from app.core.i18n import error_message, language
from app.middleware.security import SecurityMiddleware
from app.services.assistance import DISABLED, AssistanceInput, AssistanceService, StatusInput
from app.web import SPAFiles

RESOURCES = Path(__file__).parent / "resources"
logging.getLogger("httpx").setLevel(logging.WARNING)
logging.getLogger("httpcore").setLevel(logging.WARNING)


def create_app(settings=None, provider_override=None):
    s = settings or get_settings()

    @asynccontextmanager
    async def lifespan(app):
        app.state.redis = (
            from_url(s.redis_url, socket_connect_timeout=3, socket_timeout=3)
            if s.redis_url
            else None
        )
        app.state.engine = (
            create_engine(
                s.database_url.get_secret_value(), pool_pre_ping=True, hide_parameters=True
            )
            if s.assistance_enabled
            else None
        )
        async with httpx.AsyncClient(follow_redirects=False, trust_env=False) as client:
            app.state.ai = AIService(
                s, provider_override or make_provider(s, client, app.state.redis), app.state.redis
            )
            app.state.assistance = AssistanceService(s, app.state.engine, client, app.state.redis)

            async def retention_loop():
                while True:
                    try:
                        await asyncio.to_thread(app.state.assistance.purge_expired)
                    except Exception:
                        # Never log SQL arguments or sensitive connection details.
                        logging.getLogger("safespace").warning("assistance_retention_failed")
                    await asyncio.sleep(3600)

            cleanup = asyncio.create_task(retention_loop()) if s.assistance_enabled else None
            try:
                yield
            finally:
                if cleanup:
                    cleanup.cancel()
                    with suppress(asyncio.CancelledError):
                        await cleanup
        if app.state.redis:
            await app.state.redis.aclose()
        if app.state.engine:
            app.state.engine.dispose()

    app = FastAPI(
        title="SafeSpace AI",
        version="1.0.0",
        lifespan=lifespan,
        docs_url="/api/docs" if s.app_env != "production" else None,
        redoc_url=None,
        openapi_url="/api/openapi.json" if s.app_env != "production" else None,
    )
    app.add_middleware(
        CORSMiddleware,
        allow_origins=s.allowed_origins.split(","),
        allow_methods=["GET", "POST"],
        allow_headers=["Content-Type"],
        allow_credentials=False,
    )
    app.add_middleware(SecurityMiddleware, settings=s, state=app.state)
    app.add_middleware(GZipMiddleware, minimum_size=1000)

    def ok(request, data):
        return {"success": True, "data": data, "request_id": request.state.request_id}

    def error(request, code, message, status):
        return JSONResponse(
            {
                "success": False,
                "error": {
                    "code": code,
                    "message_kk": message,
                    "message": error_message(code, message, language(request.headers)),
                },
                "request_id": getattr(request.state, "request_id", ""),
            },
            status_code=status,
        )

    @app.exception_handler(ServiceError)
    async def service_error(request, exc):
        return error(request, exc.code, exc.message, exc.status)

    @app.exception_handler(RequestValidationError)
    async def validation_error(request, exc):
        return error(
            request,
            "VALIDATION_ERROR",
            "Енгізілген мәліметтерді тексеріңіз. Міндетті өрістер мен келісімді толтырыңыз.",
            422,
        )

    @app.exception_handler(TimeoutError)
    async def overall_timeout(request, exc):
        return error(request, "AI_TIMEOUT", "Жауап күту уақыты аяқталды. Қайта көріңіз.", 504)

    @app.exception_handler(HTTPException)
    async def http_error(request, exc):
        return error(request, "HTTP_ERROR", "Сұралған әрекет қолжетімсіз.", exc.status_code)

    @app.exception_handler(Exception)
    async def unexpected_error(request, exc):
        # Intentionally omit exception/body/URL logging; errors can contain sensitive payloads.
        return error(
            request, "INTERNAL_ERROR", "Қызмет уақытша қолжетімсіз. Кейінірек көріңіз.", 503
        )

    @app.get("/api/v1/health/live")
    async def live(request: Request):
        return ok(request, {"status": "ok"})

    @app.get("/api/v1/health/ready")
    async def ready(request: Request):
        try:
            if app.state.redis:
                await app.state.redis.ping()
            if app.state.engine:

                def database_ready():
                    with app.state.engine.connect() as conn:
                        conn.execute(text("SELECT id FROM assistance_requests LIMIT 1"))

                await asyncio.to_thread(database_ready)
        except Exception as exc:
            raise ServiceError("NOT_READY", "Қызмет әзірге дайын емес.") from exc
        return ok(request, {"status": "ready", "ai_configured": s.ai_enabled})

    @app.get("/api/v1/config/public")
    async def config(request: Request):
        return ok(
            request,
            {
                "ai_enabled": s.ai_enabled,
                "ai_provider": s.ai_provider if s.ai_enabled else None,
                "max_input_chars": s.ai_max_input_chars,
                "max_chat_messages": s.ai_max_chat_messages,
                "assistance_enabled": s.assistance_enabled,
                "locale": "kk-KZ",
                "supported_locales": ["kk", "ru"],
                "chat_fallback_enabled": True,
                "chat_context_window": 15,
                "chat_provider_calls_per_turn": 2,
                "ai_backup_models_configured": len(getattr(app.state.ai.provider, "fallbacks", [])),
            },
        )

    @app.get("/api/v1/ai/status")
    async def ai_status(request: Request):
        return ok(request, {"configured": s.ai_enabled, "availability_checked": False})

    @app.post("/api/v1/analysis")
    async def analyze(request: Request, body: AnalysisInput):
        async with asyncio.timeout(165):
            return ok(request, (await app.state.ai.analyze(body)).model_dump())

    @app.post("/api/v1/chat")
    async def chat(request: Request, body: ChatInput):
        try:
            # Reserve network time inside the five-second browser budget.
            async with asyncio.timeout(min(s.ai_chat_deadline_seconds, 3.8)):
                return ok(request, await app.state.ai.chat(body))
        except TimeoutError:
            return ok(request, support_fallback(body.locale, body.messages))
        except ServiceError as exc:
            if not exc.code.startswith("AI_"):
                raise
            return ok(request, support_fallback(body.locale, body.messages))

    @app.get("/api/v1/resources")
    async def resources(request: Request):
        return ok(request, json.loads((RESOURCES / "education.json").read_text(encoding="utf-8")))

    @app.get("/api/v1/help-centers")
    async def centers(request: Request):
        entries = json.loads((RESOURCES / "help_centers.json").read_text(encoding="utf-8"))
        return ok(
            request, [r for r in entries if r.get("verified_at") and r.get("official_source_url")]
        )

    @app.get("/api/v1/assistance/status")
    async def assistance_status(request: Request):
        return ok(
            request,
            {
                "enabled": s.assistance_enabled,
                "organization_kk": s.assistance_organization if s.assistance_enabled else None,
                "privacy_url": s.assistance_privacy_url if s.assistance_enabled else None,
                "message_kk": "Өтінішті келісіміңізбен жіберуге болады."
                if s.assistance_enabled
                else DISABLED,
            },
        )

    @app.post("/api/v1/assistance/requests")
    async def assistance_submit(request: Request, body: AssistanceInput):
        return ok(request, await app.state.assistance.submit(body))

    @app.post("/api/v1/assistance/requests/status")
    async def assistance_lookup(request: Request, body: StatusInput):
        if not s.assistance_enabled:
            raise ServiceError("ASSISTANCE_DISABLED", DISABLED)
        return ok(request, await asyncio.to_thread(app.state.assistance.lookup, body.token))

    if s.assistance_enabled:

        @app.post("/api/v1/assistance/callback")
        async def callback(request: Request):
            return ok(
                request, await app.state.assistance.callback(await request.body(), request.headers)
            )

    if s.static_dir:
        app.mount("/", SPAFiles(directory=s.static_dir, html=True), name="frontend")
    return app


app = create_app()
