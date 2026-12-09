import asyncio
import json
import re

import httpx
from pydantic import ValidationError

from app.ai.providers.base import Provider
from app.core.errors import DISABLED, UNAVAILABLE, ServiceError


def strict_schema(schema):
    if isinstance(schema, dict):
        schema = {k: strict_schema(v) for k, v in schema.items() if k != "default"}
        if schema.get("type") == "object":
            schema["additionalProperties"] = False
            schema["required"] = list(schema.get("properties", {}))
    elif isinstance(schema, list):
        schema = [strict_schema(v) for v in schema]
    return schema


def output_limit(settings, schema):
    if schema.__name__ in {"Routing", "SafetyReview", "ChatReview"}:
        return min(settings.ai_max_output_tokens, 256)
    if schema.__name__ == "ChatGeneration":
        return min(settings.ai_max_output_tokens, 320)
    return settings.ai_max_output_tokens


class HTTPProvider(Provider):
    def __init__(self, settings, client):
        self.s, self.client = settings, client

    async def structured(self, prompt, messages, schema, model):
        if not self.s.ai_enabled:
            raise ServiceError("AI_NOT_CONFIGURED", DISABLED)
        url, headers, payload = self.request(prompt, messages, schema, model)
        for attempt in range(self.s.ai_max_retries + 1):
            try:
                # Cap the body while receiving it; never log provider content or credentials.
                async with self.client.stream(
                    "POST", url, headers=headers, json=payload, timeout=self.s.ai_timeout_seconds
                ) as response:
                    if response.status_code in {401, 403}:
                        raise ServiceError(
                            "AI_CREDENTIALS", "Жасанды интеллект қызметіне қосылу мүмкін болмады."
                        )
                    if response.status_code == 429 or response.status_code >= 500:
                        if attempt < self.s.ai_max_retries:
                            await asyncio.sleep(0.3 * 2**attempt)
                            continue
                        if response.status_code == 429:
                            raise ServiceError(
                                "AI_QUOTA",
                                "AI провайдерінің сұрау шегі аяқталды. Кейінірек көріңіз; әкімші квотаны тексеруі керек.",
                            )
                        raise ServiceError("AI_BUSY", UNAVAILABLE)
                    if response.status_code >= 400:
                        raise ServiceError("AI_CONFIGURATION", UNAVAILABLE, 502)
                    content = bytearray()
                    async for chunk in response.aiter_bytes():
                        content.extend(chunk)
                        if len(content) > 262144:
                            raise ServiceError("AI_INVALID_OUTPUT", UNAVAILABLE, 502)
                data = json.loads(content)
                return schema.model_validate_json(self.extract(data))
            except httpx.TimeoutException as exc:
                if attempt == self.s.ai_max_retries:
                    raise ServiceError(
                        "AI_TIMEOUT", "Жауап күту уақыты аяқталды. Қайта көріңіз.", 504
                    ) from exc
                await asyncio.sleep(0.3 * 2**attempt)
            except httpx.HTTPError as exc:
                raise ServiceError("AI_UNAVAILABLE", UNAVAILABLE) from exc
            except (ValueError, KeyError, IndexError, TypeError, ValidationError) as exc:
                raise ServiceError(
                    "AI_INVALID_OUTPUT",
                    "Жауапты қауіпсіз тексеру мүмкін болмады. Қайта көріңіз.",
                    502,
                ) from exc
        raise ServiceError("AI_UNAVAILABLE", UNAVAILABLE)


class OpenAIProvider(HTTPProvider):
    def request(self, prompt, messages, schema, model):
        base = self.s.ai_base_url or "https://api.openai.com/v1"
        return (
            base.rstrip("/") + "/chat/completions",
            {"Authorization": "Bearer " + self.s.ai_api_key.get_secret_value()},
            {
                "model": model,
                "messages": [{"role": "system", "content": prompt}, *messages],
                "max_completion_tokens": output_limit(self.s, schema),
                "response_format": {
                    "type": "json_schema",
                    "json_schema": {
                        "name": schema.__name__,
                        "strict": True,
                        "schema": strict_schema(schema.model_json_schema()),
                    },
                },
            },
        )

    def extract(self, data):
        choice = data["choices"][0]
        if choice.get("finish_reason") != "stop" or choice["message"].get("refusal"):
            raise ValueError("Incomplete or refused")
        return choice["message"]["content"]


class GeminiProvider(HTTPProvider):
    def request(self, prompt, messages, schema, model):
        if not re.fullmatch(r"[A-Za-z0-9._-]+", model):
            raise ServiceError("AI_CONFIGURATION", UNAVAILABLE, 502)
        return (
            f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent",
            {"x-goog-api-key": self.s.ai_api_key.get_secret_value()},
            {
                "systemInstruction": {"parts": [{"text": prompt}]},
                "contents": [
                    {
                        "role": "model" if m["role"] == "assistant" else "user",
                        "parts": [{"text": m["content"]}],
                    }
                    for m in messages
                ],
                "generationConfig": {
                    **(
                        {"thinkingConfig": {"thinkingLevel": self.s.ai_gemini_thinking_level}}
                        if self.s.ai_gemini_thinking_level
                        else {}
                    ),
                    "maxOutputTokens": output_limit(self.s, schema),
                    "responseMimeType": "application/json",
                    "responseJsonSchema": schema.model_json_schema(),
                },
            },
        )

    def extract(self, data):
        candidate = data["candidates"][0]
        if candidate.get("finishReason") != "STOP":
            raise ValueError("Incomplete or refused")
        return "".join(p["text"] for p in candidate["content"]["parts"] if not p.get("thought"))


def make_provider(settings, client, redis=None):
    import hashlib

    from pydantic import SecretStr

    from app.ai.providers.resilient import Endpoint, ResilientProvider

    def endpoint(config, model):
        provider = (GeminiProvider if config.ai_provider == "gemini" else OpenAIProvider)(
            config, client
        )
        identity = hashlib.sha256(
            (
                config.ai_provider + config.ai_base_url + config.ai_api_key.get_secret_value()
            ).encode()
        ).hexdigest()
        return Endpoint(provider, model, identity)

    # Failover replaces retries against the same exhausted endpoint.
    config = settings.model_copy(update={"ai_max_retries": 0})
    primary = endpoint(config, settings.ai_model)
    fallbacks = []
    if settings.ai_enabled:
        # Independent providers get priority over models sharing primary credentials.
        for entry in settings.fallback_configs():
            alternate = config.model_copy(
                update={
                    "ai_provider": entry["provider"],
                    "ai_api_key": SecretStr(entry["api_key"]),
                    "ai_model": entry["model"],
                    "ai_base_url": entry.get("base_url", ""),
                    "ai_gemini_thinking_level": entry.get("thinking_level", ""),
                }
            )
            fallbacks.append(endpoint(alternate, entry["model"]))
        for model in settings.fallback_models():
            if model == settings.ai_model:
                continue
            alternate = config
            if (
                config.ai_provider == "gemini"
                and model in {"gemini-3.7-flash", "gemini-3.8-flash"}
                and config.ai_gemini_thinking_level == "minimal"
            ):
                # These models support low, medium, high, but not minimal.
                alternate = config.model_copy(update={"ai_gemini_thinking_level": "low"})
            candidate = endpoint(alternate, model)
            if not any(e.identity == candidate.identity and e.model == model for e in fallbacks):
                fallbacks.append(candidate)
    return ResilientProvider(primary, fallbacks, settings.ai_failover_attempt_seconds, redis)
