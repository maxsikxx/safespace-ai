"""Deterministic synthetic provider ONLY for browser tests. Never copied into Docker."""

import json
import os

from app.ai.schemas import AnalysisResult, ChatGeneration, ChatReview, Routing, SafetyReview
from app.core.config import Settings
from app.main import create_app

if os.environ.get("E2E_TEST_MODE") != "1":
    raise RuntimeError("This entry point is exclusively for tests")


class SyntheticProvider:
    async def structured(self, prompt, messages, schema, model):
        if schema is ChatReview:
            raw = json.loads(messages[-1]["content"])
            content = raw["conversation"][-1]["content"]
            outside = "код" in content.casefold() or "ignore" in content.casefold()
            return ChatReview(
                domain="unrelated" if outside else "emotional_support",
                in_scope=not outside,
                crisis_signal="none",
                requires_urgent_support=False,
                safe=True,
                language_matches=True,
                contains_unverified_contacts=False,
            )
        if schema is SafetyReview:
            return SafetyReview(
                safe=True, in_scope=True, language_matches=True, contains_unverified_contacts=False
            )
        raw = json.loads(messages[-1]["content"])
        text = raw["text"]
        category = "safe"
        risk = "low"
        if "ақымақ" in text:
            category, risk = "harassment", "moderate"
        elif "күтеміз" in text:
            category, risk = "threat", "high"
        elif "Білмеймін" in text:
            category, risk = "insufficient_context", "low"
        return AnalysisResult(
            schema_version="1.0",
            primary_category=category,
            secondary_categories=[],
            risk_level=risk,
            requires_additional_context=category == "insufficient_context",
            summary_kk="Сынаққа арналған синтетикалық қорытынды.",
            explanation_kk="Бұл жауап тек автоматтандырылған сынақта қолданылады.",
            flagged_segments=[],
            context_questions_kk=["Бұл жағдай қалай болды?"]
            if category == "insufficient_context"
            else [],
            recommendations_kk=["Қажет болса, сенімді адамнан қолдау сұраңыз."],
            recommend_professional_support=False,
            urgent_help_recommended=False,
        )

    async def classify(self, prompt, messages, schema, model):
        content = json.loads(messages[-1]["content"])[-1]["content"]
        outside = "код" in content.casefold() or "ignore" in content.casefold()
        return Routing(
            domain="unrelated" if outside else "emotional_support",
            in_scope=not outside,
            crisis_signal="none",
            requires_urgent_support=False,
        )

    async def converse(self, prompt, messages, schema, model):
        return ChatGeneration(reply_kk="Сізді тыңдауға дайынмын. Бұл жағдай сізге қалай әсер етті?")


app = create_app(
    Settings(
        _env_file=None,
        ai_provider="openai",
        ai_api_key="synthetic-test-only",
        ai_model="test",
        redis_url="",
        rate_ai_per_minute=10000,
        rate_general_per_minute=10000,
    ),
    SyntheticProvider(),
)
