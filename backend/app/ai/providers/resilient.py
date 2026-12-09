"""Bounded failover; only availability failures trigger another endpoint.

No prompts, responses or credentials are stored in the circuit breaker.
Safety rejections are never treated as a reason to bypass the reviewer.
"""

import asyncio
import hashlib
import time
from contextvars import ContextVar
from dataclasses import dataclass

from redis.exceptions import RedisError

from app.ai.providers.base import Provider
from app.core.errors import UNAVAILABLE, ServiceError

RECOVERABLE = {
    "AI_QUOTA",
    "AI_BUSY",
    "AI_TIMEOUT",
    "AI_UNAVAILABLE",
    "AI_CREDENTIALS",
    "AI_CONFIGURATION",
    "AI_NOT_CONFIGURED",
}

analysis_request = ContextVar("analysis_request", default=False)


@dataclass
class Endpoint:
    provider: Provider
    model: str
    identity: str


class ResilientProvider(Provider):
    def __init__(self, primary, fallbacks, attempt_seconds=1.5, redis=None):
        self.primary = primary
        self.fallbacks = fallbacks
        self.attempt_seconds = attempt_seconds
        self.redis = redis
        self.cooldowns = {}
        self.preferred = {}

    def key(self, endpoint):
        return (
            "ai:circuit:"
            + hashlib.sha256((endpoint.identity + ":" + endpoint.model).encode()).hexdigest()
        )

    async def cooling(self, key):
        if self.cooldowns.get(key, 0) > time.monotonic():
            return True
        if self.redis is not None:
            try:
                async with asyncio.timeout(0.1):
                    return bool(await self.redis.exists(key))
            except (TimeoutError, OSError, RedisError):
                pass
        return False

    async def cool(self, key, code):
        seconds = 300 if code in {"AI_QUOTA", "AI_CREDENTIALS", "AI_CONFIGURATION"} else 15
        self.cooldowns[key] = time.monotonic() + seconds
        if self.redis is not None:
            try:
                async with asyncio.timeout(0.1):
                    await self.redis.set(key, "1", ex=seconds)
            except (TimeoutError, OSError, RedisError):
                pass

    async def structured(self, prompt, messages, schema, model):
        requested = Endpoint(self.primary.provider, model, self.primary.identity)
        seen = set()
        last = ServiceError("AI_UNAVAILABLE", UNAVAILABLE)
        # Full analysis has a larger budget. Chat's outer deadline always wins.
        budget = 25 if analysis_request.get() else self.attempt_seconds
        candidates = [requested, *self.fallbacks]
        preference_key = self.key(requested)
        preferred, expires = self.preferred.get(preference_key, (None, 0))
        if expires > time.monotonic():
            candidates.sort(key=lambda endpoint: self.key(endpoint) != preferred)
        for endpoint in candidates:
            key = self.key(endpoint)
            if key in seen or await self.cooling(key):
                continue
            seen.add(key)
            try:
                async with asyncio.timeout(budget):
                    result = await endpoint.provider.structured(
                        prompt, messages, schema, endpoint.model
                    )
                # Retain only an endpoint hash, never conversation content. A working
                # backup serves the next turn/review without probing slow primaries.
                self.preferred[preference_key] = (key, time.monotonic() + 60)
                return result
            except TimeoutError:
                last = ServiceError("AI_TIMEOUT", UNAVAILABLE, 504)
            except ServiceError as error:
                if error.code not in RECOVERABLE:
                    raise
                last = error
            await self.cool(key, last.code)
        raise last
