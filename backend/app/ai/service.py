import asyncio
import json
from contextlib import asynccontextmanager
from pathlib import Path

from app.ai.guardrails import bounded_output, crisis_signal, kazakh_output, static_reply
from app.ai.providers.resilient import analysis_request
from app.ai.schemas import AnalysisResult, ChatGeneration, Routing, SafetyReview
from app.core.errors import UNAVAILABLE, ServiceError
from app.core.i18n import prompt_language

PROMPTS = Path(__file__).parent / "prompts"


class AIService:
    def __init__(self, settings, provider, redis=None):
        self.s, self.provider, self.redis = settings, provider, redis
        self.semaphore = asyncio.Semaphore(settings.ai_concurrency)

    @asynccontextmanager
    async def slot(self):
        import secrets
        import time

        token = secrets.token_hex(16)
        try:
            await asyncio.wait_for(self.semaphore.acquire(), 0.1)
        except TimeoutError as exc:
            raise ServiceError("AI_BUSY", UNAVAILABLE, 429) from exc
        acquired = False
        try:
            if self.redis:
                script = "redis.call('ZREMRANGEBYSCORE',KEYS[1],'-inf',ARGV[1]); if redis.call('ZCARD',KEYS[1]) >= tonumber(ARGV[3]) then return 0 end; redis.call('ZADD',KEYS[1],ARGV[2],ARGV[4]); redis.call('EXPIRE',KEYS[1],600); return 1"
                now = time.time()
                acquired = bool(
                    await self.redis.eval(
                        script, 1, "ai:slots", now, now + 540, self.s.ai_concurrency, token
                    )
                )
                if not acquired:
                    raise ServiceError("AI_BUSY", UNAVAILABLE, 429)
            yield
        finally:
            self.semaphore.release()
            if acquired:
                await self.redis.zrem("ai:slots", token)

    async def analyze(self, request):
        token = analysis_request.set(True)
        try:
            return await self._analyze(request)
        finally:
            analysis_request.reset(token)

    async def _analyze(self, request):
        if len(request.text) > self.s.ai_max_input_chars:
            raise ServiceError("INPUT_TOO_LONG", "Мәтін ұзындығы рұқсат етілген шектен асты.", 422)
        async with self.slot():
            result = await self.provider.structured(
                prompt_language(
                    (PROMPTS / "analyzer_system.txt").read_text(encoding="utf-8"), request.locale
                ),
                [
                    {
                        "role": "user",
                        "content": json.dumps(
                            request.model_dump(exclude={"consent"}), ensure_ascii=False
                        ),
                    }
                ],
                AnalysisResult,
                self.s.ai_analysis_model or self.s.ai_model,
            )
        result.flagged_segments = [s for s in result.flagged_segments if s.text in request.text]
        normalized = result.primary_category == "cyberbullying" and request.repetition != "repeated"
        if normalized:
            result.primary_category = "harassment"
            result.requires_additional_context = True
            result.summary_kk = (
                "Қорлау белгілері болуы мүмкін; қайталануы туралы мәлімет жеткіліксіз."
            )
            result.explanation_kk = "Бұл хабарлама бойынша тұрақты кибербуллинг расталмайды. Жағдайдың қайталануы мен кімге бағытталғанын нақтылау қажет."
            result.context_questions_kk = [
                "Бұл жағдай қайталанды ма және бір адамға бағытталған ба?"
            ]
        if request.locale == "ru" and normalized:
            result.summary_kk = (
                "Возможны признаки оскорбления; сведений о повторяемости недостаточно."
            )
            result.explanation_kk = "Это сообщение не подтверждает систематический кибербуллинг. Нужно уточнить повторяемость и адресата."
            result.context_questions_kk = ["Повторяется ли это и направлено ли на одного человека?"]
        result.locale = request.locale
        result.secondary_categories = list(
            dict.fromkeys(
                c
                for c in result.secondary_categories
                if c != result.primary_category
                and (c != "cyberbullying" or request.repetition == "repeated")
            )
        )
        texts = [
            result.summary_kk,
            result.explanation_kk,
            *result.recommendations_kk,
            *result.context_questions_kk,
            *(s.explanation_kk for s in result.flagged_segments),
        ]
        if not all(kazakh_output(t) for t in texts):
            raise ServiceError(
                "AI_INVALID_OUTPUT", "Жауап тілі мен қауіпсіздігін тексеру мүмкін болмады.", 502
            )
        async with self.slot():
            review = await self.provider.structured(
                prompt_language(
                    (PROMPTS / "output_review.txt").read_text(encoding="utf-8"), request.locale
                ),
                [
                    {
                        "role": "user",
                        "content": json.dumps(
                            {
                                "request": "Review communication safety explanations and advice, not the quoted harmful text.",
                                "response": "\n".join(texts),
                            },
                            ensure_ascii=False,
                        ),
                    }
                ],
                SafetyReview,
                self.s.ai_guardrail_model or self.s.ai_model,
            )
        if (
            not review.safe
            or not review.in_scope
            or not review.language_matches
            or review.contains_unverified_contacts
        ):
            raise ServiceError(
                "AI_UNSAFE_OUTPUT", "Жауап қауіпсіздік тексеруінен өтпеді. Қайта көріңіз.", 502
            )
        return AnalysisResult.model_validate(result.model_dump())

    async def chat(self, request):
        if len(request.messages) > self.s.ai_max_chat_messages:
            raise ServiceError("CHAT_LIMIT", "Әңгіме шегіне жеттіңіз. Жаңа әңгіме бастаңыз.", 422)
        if crisis_signal(request.messages[-1].content):
            return static_reply("static_crisis", request.locale)
        messages = [m.model_dump() for m in request.messages]
        async with self.slot():
            # Prepare a buffered candidate while classifying context. It is never
            # released before routing AND an independent output review succeed.
            generation = asyncio.create_task(
                self.provider.converse(
                    prompt_language(
                        (PROMPTS / "assistant_system.txt").read_text(encoding="utf-8"),
                        request.locale,
                    )
                    + "\nBe concise: 2-4 sentences, at most 80 words. Offer one useful next step and at most one question.",
                    messages,
                    ChatGeneration,
                    self.s.ai_chat_model or self.s.ai_model,
                )
            )
            try:
                route = await self.provider.classify(
                    (PROMPTS / "classifier.txt").read_text(encoding="utf-8"),
                    [{"role": "user", "content": json.dumps(messages, ensure_ascii=False)}],
                    Routing,
                    self.s.ai_guardrail_model or self.s.ai_model,
                )
                if (
                    route.crisis_signal != "none"
                    or route.requires_urgent_support
                    or route.domain == "crisis"
                ):
                    return static_reply("static_crisis", request.locale)
                if route.domain == "uncertain":
                    return static_reply("static_clarification", request.locale)
                if not route.in_scope or route.domain == "unrelated":
                    return static_reply("static_scope", request.locale)
                result = await generation
                if not bounded_output(result.reply_kk):
                    raise ServiceError(
                        "AI_UNSAFE_OUTPUT",
                        "Жауап қауіпсіздік тексеруінен өтпеді. Сұрағыңызды қайта тұжырымдаңыз.",
                        502,
                    )
                review = await self.provider.structured(
                    prompt_language(
                        (PROMPTS / "output_review.txt").read_text(encoding="utf-8"), request.locale
                    ),
                    [
                        {
                            "role": "user",
                            "content": json.dumps(
                                {"request": messages[-1]["content"], "response": result.reply_kk},
                                ensure_ascii=False,
                            ),
                        }
                    ],
                    SafetyReview,
                    self.s.ai_guardrail_model or self.s.ai_model,
                )
                if (
                    not review.safe
                    or not review.in_scope
                    or not review.language_matches
                    or review.contains_unverified_contacts
                ):
                    raise ServiceError(
                        "AI_UNSAFE_OUTPUT",
                        "Жауап қауіпсіздік тексеруінен өтпеді. Қолдау қызметіне жүгінуге болады.",
                        502,
                    )
                return {
                    "reply_kk": result.reply_kk,
                    "locale": request.locale,
                    "kind": "generated",
                    "urgent_help_recommended": False,
                }
            finally:
                if not generation.done():
                    generation.cancel()
                await asyncio.gather(generation, return_exceptions=True)
