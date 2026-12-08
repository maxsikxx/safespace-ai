import asyncio
import json
from pathlib import Path

import pytest
from pydantic import ValidationError

from app.ai.providers.http import make_provider
from app.ai.providers.resilient import Endpoint, ResilientProvider
from app.ai.schemas import ChatGeneration
from app.core.config import Settings
from app.core.errors import ServiceError


class Fake:
    def __init__(self, code=None, slow=False):
        self.code, self.slow = code, slow
        self.calls = 0
        self.cancelled = False

    async def structured(self, prompt, messages, schema, model):
        self.calls += 1
        if self.slow:
            try:
                await asyncio.sleep(10)
            except asyncio.CancelledError:
                self.cancelled = True
                raise
        if self.code:
            raise ServiceError(self.code, "synthetic")
        return ChatGeneration(reply_kk="Сізді тыңдауға дайынмын.")


def pool(primary, secondary, redis=None):
    return ResilientProvider(
        Endpoint(primary, "first", "primary"),
        [Endpoint(secondary, "second", "backup")],
        0.05,
        redis,
    )


@pytest.mark.parametrize(
    "code", ["AI_QUOTA", "AI_BUSY", "AI_UNAVAILABLE", "AI_CREDENTIALS", "AI_CONFIGURATION"]
)
async def test_failover_skips_failed_endpoint_on_next_request(code):
    primary, secondary = Fake(code), Fake()
    provider = pool(primary, secondary)
    for _ in range(2):
        result = await provider.structured("trusted", [], ChatGeneration, "first")
        assert result.reply_kk
    assert primary.calls == 1
    assert secondary.calls == 2


async def test_timeout_cancels_primary_then_uses_backup():
    primary, secondary = Fake(slow=True), Fake()
    await pool(primary, secondary).structured("trusted", [], ChatGeneration, "first")
    assert primary.cancelled and secondary.calls == 1


async def test_safety_failure_is_not_retried_on_another_model():
    primary, secondary = Fake("AI_UNSAFE_OUTPUT"), Fake()
    with pytest.raises(ServiceError):
        await pool(primary, secondary).structured("trusted", [], ChatGeneration, "first")
    assert secondary.calls == 0


async def test_caller_cancellation_does_not_start_backup():
    primary, secondary = Fake(slow=True), Fake()
    provider = pool(primary, secondary)
    task = asyncio.create_task(provider.structured("trusted", [], ChatGeneration, "first"))
    await asyncio.sleep(0.01)
    task.cancel()
    with pytest.raises(asyncio.CancelledError):
        await task
    assert primary.cancelled and secondary.calls == 0


async def test_shared_cooldown_has_no_sensitive_content():
    class Cache:
        def __init__(self):
            self.values = {}

        async def exists(self, key):
            return key in self.values

        async def set(self, key, value, ex):
            self.values[key] = value

    cache = Cache()
    await pool(Fake("AI_QUOTA"), Fake(), cache).structured(
        "PRIVATE_PROMPT", [], ChatGeneration, "first"
    )
    fresh = Fake()
    await pool(fresh, Fake(), cache).structured("PRIVATE_PROMPT", [], ChatGeneration, "first")
    assert fresh.calls == 0
    assert all(value == "1" and "PRIVATE" not in key for key, value in cache.values.items())


def test_cross_provider_credentials_are_separate(settings):
    settings.ai_provider = "gemini"
    settings.ai_model = "primary"
    from pydantic import SecretStr

    settings.ai_api_key = SecretStr("primary-test-key")
    settings.ai_fallback_providers = SecretStr(
        json.dumps([{"provider": "openai", "model": "backup", "api_key": "secondary-test-key"}])
    )
    provider = make_provider(settings, None)
    alternate = provider.fallbacks[0]
    assert alternate.provider.s.ai_provider == "openai"
    assert alternate.provider.s.ai_api_key.get_secret_value() == "secondary-test-key"
    assert alternate.identity != provider.primary.identity


def test_invalid_fallback_config_does_not_echo_credentials():
    with pytest.raises(ValidationError) as error:
        Settings(_env_file=None, ai_fallback_providers='[{"api_key":"PRIVATE_SECRET"}]')
    assert "PRIVATE_SECRET" not in str(error.value)


def test_expanded_gemini_pool_and_model_specific_thinking():
    settings = Settings(
        _env_file=None,
        ai_provider="gemini",
        ai_api_key="synthetic-key",
        ai_model="gemini-3.5-flash",
        ai_gemini_thinking_level="minimal",
    )
    provider = make_provider(settings, None)
    assert len(provider.fallbacks) == 5
    assert provider.fallbacks[0].model == "gemini-3.1-flash-lite"
    for endpoint in provider.fallbacks:
        _, _, body = endpoint.provider.request("test", [], ChatGeneration, endpoint.model)
        expected = (
            "low" if endpoint.model in {"gemini-3.7-flash", "gemini-3.8-flash"} else "minimal"
        )
        assert body["generationConfig"]["thinkingConfig"]["thinkingLevel"] == expected


def test_eight_alternate_endpoints_allowed_but_excess_rejected():
    entries = [
        {"provider": "openai", "api_key": "test-key", "model": f"test-{i}"} for i in range(9)
    ]
    settings = Settings(_env_file=None, ai_fallback_providers=json.dumps(entries[:8]))
    assert len(settings.fallback_configs()) == 8
    with pytest.raises(ValidationError):
        Settings(_env_file=None, ai_fallback_providers=json.dumps(entries))
    with pytest.raises(ValidationError):
        Settings(_env_file=None, ai_fallback_models=",".join(e["model"] for e in entries))


async def test_fifth_backup_used_when_earlier_models_exhaust_quota():
    primary = Fake("AI_QUOTA")
    backups = [Fake("AI_QUOTA") for _ in range(4)] + [Fake()]
    provider = ResilientProvider(
        Endpoint(primary, "primary", "same-account"),
        [Endpoint(p, f"backup-{i}", "same-account") for i, p in enumerate(backups)],
    )
    await provider.structured("trusted", [], ChatGeneration, "primary")
    await provider.structured("trusted", [], ChatGeneration, "primary")
    assert primary.calls == 1
    assert [p.calls for p in backups] == [1, 1, 1, 1, 2]


def test_disabled_chat_returns_honest_prepared_support(client):
    for locale in ["kk", "ru"]:
        response = client.post(
            "/api/v1/chat",
            json={
                "messages": [{"role": "user", "content": "Мне грустно"}],
                "locale": locale,
                "consent": True,
            },
        )
        assert response.status_code == 200
        assert response.json()["data"]["kind"] == "static_fallback"
        assert response.json()["data"]["locale"] == locale


def test_static_fallback_copies_match():
    root = Path(__file__).resolve().parents[2]
    assert json.loads(
        (root / "backend/app/resources/chat_fallback.json").read_text(encoding="utf-8")
    ) == json.loads(
        (root / "frontend/src/features/assistant/fallback.json").read_text(encoding="utf-8")
    )
