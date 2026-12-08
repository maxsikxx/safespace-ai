import json

import httpx
import pytest

from app.ai.providers.http import GeminiProvider, OpenAIProvider
from app.ai.schemas import AnalysisResult
from app.core.config import Settings
from app.core.errors import ServiceError


def provider_settings():
    return Settings(
        _env_file=None,
        ai_provider="openai",
        ai_api_key="test-key",
        ai_model="test-model",
        ai_max_retries=0,
    )


@pytest.mark.parametrize(
    "status,body,expected",
    [
        (401, {}, "AI_CREDENTIALS"),
        (429, {}, "AI_QUOTA"),
        (500, {}, "AI_BUSY"),
        (400, {}, "AI_CONFIGURATION"),
        (
            200,
            {"choices": [{"finish_reason": "stop", "message": {"content": "not json"}}]},
            "AI_INVALID_OUTPUT",
        ),
        (200, {}, "AI_INVALID_OUTPUT"),
    ],
)
async def test_provider_failures(status, body, expected):
    async with httpx.AsyncClient(
        transport=httpx.MockTransport(lambda r: httpx.Response(status, json=body))
    ) as client:
        with pytest.raises(ServiceError) as error:
            await OpenAIProvider(provider_settings(), client).structured(
                "trusted", [], AnalysisResult, "test"
            )
        assert error.value.code == expected


async def test_timeout():
    def timeout(request):
        raise httpx.ReadTimeout("private provider detail")

    async with httpx.AsyncClient(transport=httpx.MockTransport(timeout)) as client:
        with pytest.raises(ServiceError) as error:
            await OpenAIProvider(provider_settings(), client).structured(
                "trusted", [], AnalysisResult, "test"
            )
        assert error.value.code == "AI_TIMEOUT"
        assert "private" not in error.value.message


@pytest.mark.parametrize("provider_class", [OpenAIProvider, GeminiProvider])
async def test_real_wire_contract(provider_class, valid_result):
    def handler(request):
        payload = json.loads(request.content)
        if provider_class == OpenAIProvider:
            assert request.url.path == "/v1/chat/completions"
            assert payload["response_format"]["json_schema"]["strict"]
            assert payload["messages"][0]["role"] == "system"
            return httpx.Response(
                200,
                json={
                    "choices": [
                        {"finish_reason": "stop", "message": {"content": json.dumps(valid_result)}}
                    ]
                },
            )
        assert request.url.path.endswith(":generateContent")
        assert "responseJsonSchema" in payload["generationConfig"]
        assert request.headers["x-goog-api-key"] == "test-key"
        return httpx.Response(
            200,
            json={
                "candidates": [
                    {
                        "finishReason": "STOP",
                        "content": {"parts": [{"text": json.dumps(valid_result)}]},
                    }
                ]
            },
        )

    async with httpx.AsyncClient(transport=httpx.MockTransport(handler)) as client:
        output = await provider_class(provider_settings(), client).structured(
            "trusted", [], AnalysisResult, "test"
        )
        assert output.primary_category == "harassment"


async def test_bounded_retry_only_transient(valid_result):
    count = 0

    def handler(request):
        nonlocal count
        count += 1
        return (
            httpx.Response(500, json={})
            if count == 1
            else httpx.Response(
                200,
                json={
                    "choices": [
                        {"finish_reason": "stop", "message": {"content": json.dumps(valid_result)}}
                    ]
                },
            )
        )

    settings = provider_settings()
    settings.ai_max_retries = 1
    async with httpx.AsyncClient(transport=httpx.MockTransport(handler)) as client:
        await OpenAIProvider(settings, client).structured("trusted", [], AnalysisResult, "test")
        assert count == 2
