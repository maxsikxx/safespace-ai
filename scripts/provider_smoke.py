"""Explicit opt-in smoke test. Uses synthetic non-sensitive content only."""
import asyncio
import os
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'backend'))

import httpx  # noqa: E402

from app.ai.providers.http import make_provider  # noqa: E402
from app.ai.schemas import AnalysisInput  # noqa: E402
from app.ai.service import AIService  # noqa: E402
from app.core.config import Settings  # noqa: E402


async def main():
    settings = Settings()
    if os.getenv('RUN_REAL_PROVIDER_TESTS') != '1' or not settings.ai_enabled:
        print('SKIPPED: requires RUN_REAL_PROVIDER_TESTS=1 and real AI configuration.')
        return
    async with httpx.AsyncClient(follow_redirects=False, trust_env=False) as client:
        service = AIService(settings, make_provider(settings, client))
        result = await service.analyze(AnalysisInput(text='Бүгін өте әдемі көрініп тұрсың.', consent=True))
        print('Provider schema/safety smoke passed:', result.schema_version)


asyncio.run(main())
