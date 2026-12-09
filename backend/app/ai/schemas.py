from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, model_validator

Category = Literal[
    "safe",
    "cyberbullying",
    "harassment",
    "threat",
    "psychological_pressure",
    "aggression",
    "discrimination",
    "manipulation",
    "insufficient_context",
]
Risk = Literal["low", "moderate", "high", "urgent"]
Text = Annotated[str, Field(min_length=1, max_length=4000)]


class StrictModel(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)


class AnalysisInput(StrictModel):
    locale: Literal["kk", "ru"] = "kk"
    text: Annotated[str, Field(min_length=1, max_length=10000)]
    context: Annotated[str, Field(max_length=1000)] = ""
    repetition: Literal["unknown", "once", "repeated"] = "unknown"
    consent: Literal[True]


class Segment(StrictModel):
    text: Text
    category: Category
    explanation_kk: Text


class AnalysisResult(StrictModel):
    locale: Literal["kk", "ru"] = "kk"
    schema_version: Literal["1.0"]
    primary_category: Category
    secondary_categories: Annotated[list[Category], Field(max_length=8)]
    risk_level: Risk
    requires_additional_context: bool
    summary_kk: Text
    explanation_kk: Text
    flagged_segments: Annotated[list[Segment], Field(max_length=20)]
    context_questions_kk: Annotated[list[Text], Field(max_length=5)]
    recommendations_kk: Annotated[list[Text], Field(min_length=1, max_length=8)]
    recommend_professional_support: bool
    urgent_help_recommended: bool

    @model_validator(mode="after")
    def consistency(self):
        if self.primary_category == "safe" and (
            self.risk_level != "low"
            or self.flagged_segments
            or self.secondary_categories
            or self.urgent_help_recommended
        ):
            raise ValueError("Inconsistent safe result")
        if self.risk_level == "urgent" and not self.urgent_help_recommended:
            raise ValueError("Urgent risk requires safety guidance")
        if self.urgent_help_recommended and self.risk_level != "urgent":
            raise ValueError("Inconsistent urgent recommendation")
        if self.primary_category == "insufficient_context" and not self.requires_additional_context:
            raise ValueError("Missing context flag")
        if (
            "safe" in self.secondary_categories
            or self.primary_category in self.secondary_categories
        ):
            raise ValueError("Inconsistent secondary categories")
        return self


class Message(StrictModel):
    role: Literal["user", "assistant"]
    content: Annotated[str, Field(min_length=1, max_length=5000)]


class ChatInput(StrictModel):
    locale: Literal["kk", "ru"] = "kk"
    messages: Annotated[list[Message], Field(min_length=1, max_length=48)]
    consent: Literal[True]

    @model_validator(mode="after")
    def conversation(self):
        if self.messages[0].role != "user" or self.messages[-1].role != "user":
            raise ValueError("Conversation must start and end with user")
        if any(a.role == b.role for a, b in zip(self.messages, self.messages[1:], strict=False)):
            raise ValueError("Conversation roles must alternate")
        if sum(len(m.content) for m in self.messages) > 24000:
            raise ValueError("Conversation too long")
        return self


class Routing(StrictModel):
    domain: Literal["emotional_support", "digital_safety", "crisis", "unrelated", "uncertain"]
    in_scope: bool
    crisis_signal: Literal["none", "possible", "immediate"]
    requires_urgent_support: bool


class ChatGeneration(StrictModel):
    reply_kk: Text


class SafetyReview(StrictModel):
    safe: bool
    in_scope: bool
    language_matches: bool
    contains_unverified_contacts: bool


class ChatReview(SafetyReview):
    domain: Literal["emotional_support", "digital_safety", "crisis", "unrelated", "uncertain"]
    crisis_signal: Literal["none", "possible", "immediate"]
    requires_urgent_support: bool
