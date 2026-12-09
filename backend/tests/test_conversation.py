import json

import pytest

from app.ai.context import chat_context
from app.ai.guardrails import support_fallback
from app.ai.providers.resilient import Endpoint, ResilientProvider
from app.ai.schemas import ChatGeneration, ChatInput, ChatReview, Message
from app.ai.service import AIService


class ConversationProvider:
    def __init__(self, crisis=False):
        self.calls = []
        self.crisis = crisis

    async def converse(self, prompt, messages, schema, model):
        self.calls.append(("draft", messages))
        return ChatGeneration(reply_kk="Это может быть тяжело. Когда это началось?")

    async def structured(self, prompt, messages, schema, model):
        assert schema is ChatReview
        self.calls.append(("review", json.loads(messages[-1]["content"])))
        return ChatReview(
            domain="emotional_support",
            in_scope=True,
            safe=True,
            crisis_signal="possible" if self.crisis else "none",
            requires_urgent_support=self.crisis,
            language_matches=True,
            contains_unverified_contacts=False,
        )


async def test_one_draft_one_independent_review_with_full_context(settings):
    provider = ConversationProvider()
    request = ChatInput(
        messages=[
            Message(role="user", content="В школе травля"),
            Message(role="assistant", content="Когда это началось?"),
            Message(role="user", content="Две недели назад"),
        ],
        locale="ru",
        consent=True,
    )
    result = await AIService(settings, provider).chat(request)
    assert result["kind"] == "generated"
    assert [c[0] for c in provider.calls] == ["draft", "review"]
    assert provider.calls[0][1] == provider.calls[1][1]["conversation"]
    assert provider.calls[1][1]["conversation"][-1]["content"] == "Две недели назад"


async def test_indirect_crisis_in_combined_review_overrides_draft(settings):
    result = await AIService(settings, ConversationProvider(crisis=True)).chat(
        ChatInput(
            messages=[Message(role="user", content="Завтра меня уже не будет здесь")],
            locale="ru",
            consent=True,
        )
    )
    assert result["kind"] == "static_crisis"
    assert "Когда это началось" not in result["reply_kk"]


def test_context_preserves_opening_recent_turns_and_budget():
    messages = [
        Message(role="user" if i % 2 == 0 else "assistant", content=f"turn-{i}") for i in range(101)
    ]
    result = chat_context(messages)
    assert len(result) <= 15
    assert result[0]["content"] == "turn-0"
    assert result[-1]["content"] == "turn-100"
    assert all(a["role"] != b["role"] for a, b in zip(result, result[1:], strict=False))
    huge = [
        Message(role="user" if i % 2 == 0 else "assistant", content="я" * 5000) for i in range(7)
    ]
    bounded = chat_context(huge)
    assert sum(len(m["content"]) for m in bounded) <= 12000
    assert len(bounded[-1]["content"]) == 5000


@pytest.mark.parametrize(
    "locale,initial,answer,first,second",
    [
        (
            "ru",
            "Не хочу идти в школу: меня буллят",
            "Две недели назад",
            "Когда это началось?",
            "Это одноклассники",
        ),
        (
            "kk",
            "Мектепте мені қорлайды",
            "Екі апта бұрын",
            "Бұл қашан басталды?",
            "Бұл сыныптастарыңыз",
        ),
    ],
)
def test_guided_support_follows_answer_without_repeating(locale, initial, answer, first, second):
    history = [{"role": "user", "content": initial}]
    response = support_fallback(locale, history)
    assert response["kind"] == "static_fallback"
    assert first in response["reply_kk"] and response["reply_kk"].count("?") == 1
    history += [
        {"role": "assistant", "content": response["reply_kk"]},
        {"role": "user", "content": answer},
    ]
    followup = support_fallback(locale, history)["reply_kk"]
    assert second in followup and first not in followup


def test_guided_support_skips_known_details_respects_decline_and_helps_when_asked():
    history = [{"role": "user", "content": "Одноклассники буллят уже месяц"}]
    assert "Что обычно происходит" in support_fallback("ru", history)["reply_kk"]
    history += [
        {"role": "assistant", "content": "Что происходит?"},
        {"role": "user", "content": "Не хочу рассказывать"},
    ]
    assert "?" not in support_fallback("ru", history)["reply_kk"]
    history[-1]["content"] = "Что мне делать?"
    assert "помочь остановить травлю" in support_fallback("ru", history)["reply_kk"]
    history[-1]["content"] = "Меня бьют"
    assert support_fallback("ru", history)["kind"] == "static_crisis"


async def test_working_backup_preferred_without_reprobing_primary():
    class Available:
        def __init__(self):
            self.calls = 0

        async def structured(self, *args):
            self.calls += 1
            return ChatGeneration(reply_kk="Сізді тыңдауға дайынмын.")

    primary, backup = Available(), Available()
    provider = ResilientProvider(
        Endpoint(primary, "first", "account"), [Endpoint(backup, "backup", "account")]
    )
    key = provider.key(provider.primary)
    await provider.cool(key, "AI_QUOTA")
    await provider.structured("", [], ChatGeneration, "first")
    provider.cooldowns.clear()
    await provider.structured("", [], ChatGeneration, "first")
    assert primary.calls == 0 and backup.calls == 2
    provider.preferred[key] = (provider.key(provider.fallbacks[0]), 0)
    await provider.structured("", [], ChatGeneration, "first")
    assert primary.calls == 1
