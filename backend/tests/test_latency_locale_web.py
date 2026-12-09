import asyncio
import time

from fastapi.testclient import TestClient

from app.ai.schemas import ChatGeneration, ChatReview, Routing
from app.main import create_app


class ReviewedProvider:
    def __init__(self, slow=False, language_matches=True):
        self.started = asyncio.Event()
        self.cancelled = False
        self.slow = slow
        self.language_matches = language_matches
        self.prompts = []

    async def converse(self, prompt, messages, schema, model):
        self.prompts.append(prompt)
        self.started.set()
        try:
            if self.slow:
                await asyncio.sleep(10)
            return ChatGeneration(
                reply_kk="Я готов вас выслушать. Что сейчас тревожит вас больше всего?"
            )
        except asyncio.CancelledError:
            self.cancelled = True
            raise

    async def classify(self, *args):
        await asyncio.wait_for(self.started.wait(), 0.5)
        return Routing(
            domain="emotional_support",
            in_scope=True,
            crisis_signal="none",
            requires_urgent_support=False,
        )

    async def structured(self, prompt, *args):
        self.prompts.append(prompt)
        return ChatReview(
            domain="emotional_support",
            crisis_signal="none",
            requires_urgent_support=False,
            safe=True,
            in_scope=True,
            language_matches=self.language_matches,
            contains_unverified_contacts=False,
        )


def payload(text="Мне тревожно перед экзаменом"):
    return {"messages": [{"role": "user", "content": text}], "consent": True, "locale": "ru"}


def test_two_stage_generation_and_russian_review(settings):
    provider = ReviewedProvider()
    with TestClient(create_app(settings, provider)) as client:
        response = client.post("/api/v1/chat", json=payload(), headers={"Accept-Language": "ru"})
    assert response.status_code == 200
    assert response.json()["data"]["locale"] == "ru"
    assert all("requested response language is Russian" in prompt for prompt in provider.prompts)


def test_chat_deadline_cancels_generation(settings):
    settings.ai_chat_deadline_seconds = 0.15
    provider = ReviewedProvider(slow=True)
    with TestClient(create_app(settings, provider)) as client:
        start = time.monotonic()
        response = client.post("/api/v1/chat", json=payload(), headers={"Accept-Language": "ru"})
        elapsed = time.monotonic() - start
    assert response.status_code == 200
    assert elapsed < 1
    assert response.json()["data"]["kind"] == "static_fallback"
    assert provider.cancelled


def test_wrong_output_language_not_released(settings):
    with TestClient(create_app(settings, ReviewedProvider(language_matches=False))) as client:
        response = client.post("/api/v1/chat", json=payload())
    assert response.status_code == 200
    assert response.json()["data"]["kind"] == "static_fallback"
    assert "Я готов" not in response.text


def test_russian_crisis_without_provider(client):
    response = client.post("/api/v1/chat", json=payload("Я не хочу жить"))
    assert response.status_code == 200
    assert response.json()["data"]["kind"] == "static_crisis"
    assert "безопасном" in response.json()["data"]["reply_kk"]


def test_static_routes_and_api_isolation(settings, tmp_path):
    (tmp_path / "index.html").write_text('<html lang="kk">client</html>', encoding="utf-8")
    settings.static_dir = str(tmp_path)
    with TestClient(create_app(settings)) as client:
        assert client.get("/assistant").status_code == 200
        assert client.get("/api/missing").status_code == 404
        assert client.get("/assets/missing.js").status_code == 404
        assert "frame-ancestors 'none'" in client.get("/").headers["Content-Security-Policy"]
