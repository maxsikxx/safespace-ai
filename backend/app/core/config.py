import json
from functools import lru_cache
from urllib.parse import urlsplit

from pydantic import SecretStr, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore", hide_input_in_errors=True)
    app_env: str = "development"
    ai_provider: str = "disabled"
    ai_api_key: SecretStr = SecretStr("")
    ai_base_url: str = ""
    ai_model: str = ""
    ai_analysis_model: str = ""
    ai_chat_model: str = ""
    ai_guardrail_model: str = ""
    ai_timeout_seconds: float = 45
    ai_max_retries: int = 2
    ai_max_input_chars: int = 5000
    ai_max_chat_messages: int = 24
    ai_max_output_tokens: int = 1800
    ai_concurrency: int = 8
    ai_chat_deadline_seconds: float = 4.5
    ai_gemini_thinking_level: str = ""
    ai_fallback_models: str = ""
    ai_fallback_providers: SecretStr = SecretStr("[]")
    ai_failover_attempt_seconds: float = 1.8
    static_dir: str = ""
    trust_railway_proxy: bool = False
    rate_ai_per_minute: int = 12
    rate_general_per_minute: int = 90
    rate_limit_secret: SecretStr = SecretStr("development-only-local-rate-secret")
    max_body_bytes: int = 131072
    redis_url: str = ""
    database_url: SecretStr = SecretStr("")
    allowed_origins: str = "http://localhost:5173,http://127.0.0.1:5173,http://localhost:8080"
    public_app_url: str = "http://localhost:8080"
    assistance_mode: str = "disabled"
    assistance_verified: bool = False
    assistance_organization: str = ""
    assistance_privacy_url: str = ""
    assistance_webhook_url: str = ""
    assistance_allowed_host: str = ""
    assistance_webhook_secret: SecretStr = SecretStr("")
    assistance_token_secret: SecretStr = SecretStr("")
    assistance_retention_days: int = 30

    @property
    def ai_enabled(self):
        return self.ai_provider in {"openai", "gemini", "compatible"} and bool(
            self.ai_api_key.get_secret_value() and self.ai_model
        )

    @property
    def assistance_enabled(self):
        return self.assistance_mode == "live"

    @model_validator(mode="after")
    def secure_config(self):
        if self.ai_provider not in {"disabled", "openai", "gemini", "compatible"}:
            raise ValueError("Unsupported AI_PROVIDER")
        if self.ai_provider == "compatible" and not self.ai_base_url:
            raise ValueError("Compatible provider requires AI_BASE_URL")
        if self.ai_base_url:
            u = urlsplit(self.ai_base_url)
            if u.scheme != "https" or not u.hostname or u.username or u.password or u.query:
                raise ValueError("AI_BASE_URL must be a trusted HTTPS URL")
        if not 1 <= self.ai_max_input_chars <= 10000 or not 2 <= self.ai_max_chat_messages <= 48:
            raise ValueError("Invalid AI size limits")
        if not 1 <= self.ai_concurrency <= 64 or not 0 <= self.ai_max_retries <= 3:
            raise ValueError("Invalid AI operational limits")
        if not 1 <= self.ai_timeout_seconds <= 45 or not 1 <= self.assistance_retention_days <= 365:
            raise ValueError("Invalid timeout or retention")
        if not 0.1 <= self.ai_chat_deadline_seconds <= 4.5:
            raise ValueError("Chat deadline must be between 0.1 and 4.5 seconds")
        if self.ai_gemini_thinking_level not in {"", "minimal", "low", "medium", "high"}:
            raise ValueError("Unsupported Gemini thinking level")
        if not 0.1 <= self.ai_failover_attempt_seconds <= 2:
            raise ValueError("Invalid failover attempt deadline")
        self.fallback_configs()  # Validate secrets without including their values in errors.
        self.fallback_models()
        if min(self.rate_ai_per_minute, self.rate_general_per_minute) < 1:
            raise ValueError("Rate limits must be positive")
        if self.assistance_mode not in {"disabled", "live"}:
            raise ValueError("Invalid assistance mode")
        if self.assistance_enabled:
            u = urlsplit(self.assistance_webhook_url)
            if not (
                self.assistance_verified
                and self.assistance_organization
                and self.assistance_privacy_url.startswith("https://")
                and self.database_url.get_secret_value()
                and self.redis_url
                and len(self.assistance_webhook_secret.get_secret_value()) >= 32
                and len(self.assistance_token_secret.get_secret_value()) >= 32
                and u.scheme == "https"
                and u.hostname == self.assistance_allowed_host
                and not u.username
                and not u.password
                and not u.query
                and u.port in {None, 443}
            ):
                raise ValueError(
                    "Live assistance requires a verified recipient and secure integration"
                )
        if self.app_env == "production":
            secret = self.rate_limit_secret.get_secret_value()
            if (
                not self.redis_url
                or len(secret) < 32
                or "development" in secret
                or "CHANGE" in secret
            ):
                raise ValueError("Production requires Redis and a random RATE_LIMIT_SECRET")
            if not self.public_app_url.startswith("https://"):
                raise ValueError("Production requires HTTPS PUBLIC_APP_URL")
            if any(not o.strip().startswith("https://") for o in self.allowed_origins.split(",")):
                raise ValueError("Production origins must use HTTPS")
            if self.assistance_enabled:
                from sqlalchemy.engine import make_url

                database = make_url(self.database_url.get_secret_value())
                password = database.password or ""
                if (
                    database.drivername != "postgresql+psycopg"
                    or len(password) < 24
                    or any(word in password.lower() for word in ("password", "change", "example"))
                ):
                    raise ValueError(
                        "Production assistance requires PostgreSQL with strong credentials"
                    )
        return self

    def fallback_configs(self):
        try:
            entries = json.loads(self.ai_fallback_providers.get_secret_value())
            if not isinstance(entries, list) or len(entries) > 8:
                raise ValueError
            for entry in entries:
                if not isinstance(entry, dict) or set(entry) - {
                    "provider",
                    "api_key",
                    "model",
                    "base_url",
                    "thinking_level",
                }:
                    raise ValueError
                if entry.get("provider") not in {"openai", "gemini", "compatible"}:
                    raise ValueError
                if not all(
                    isinstance(entry.get(k), str) and entry[k].strip() for k in ("api_key", "model")
                ):
                    raise ValueError
                base = entry.get("base_url", "")
                if not isinstance(base, str) or (entry["provider"] == "compatible" and not base):
                    raise ValueError
                if base:
                    url = urlsplit(base)
                    if (
                        url.scheme != "https"
                        or not url.hostname
                        or url.username
                        or url.password
                        or url.query
                        or url.fragment
                    ):
                        raise ValueError
                if entry.get("thinking_level", "") not in {"", "minimal", "low", "medium", "high"}:
                    raise ValueError
            return entries
        except (ValueError, TypeError):
            raise ValueError("Invalid AI_FALLBACK_PROVIDERS configuration") from None

    def fallback_models(self):
        models = self.ai_fallback_models
        if not models and self.ai_provider == "gemini":
            # Listing a model does not establish quota or current availability.
            models = (
                "gemini-3.1-flash-lite,gemini-3.5-flash-lite,"
                "gemini-3-flash-preview,gemini-3.7-flash,gemini-3.8-flash"
            )
        values = list(dict.fromkeys(m.strip() for m in models.split(",") if m.strip()))
        if len(values) > 8:
            raise ValueError("AI_FALLBACK_MODELS allows at most 8 models")
        return values


@lru_cache
def get_settings():
    return Settings()
