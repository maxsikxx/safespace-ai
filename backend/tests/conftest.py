import pytest
from fastapi.testclient import TestClient

from app.core.config import Settings
from app.main import create_app


@pytest.fixture
def settings():
    return Settings(
        _env_file=None,
        redis_url="",
        ai_provider="disabled",
        rate_general_per_minute=1000,
        rate_ai_per_minute=1000,
    )


@pytest.fixture
def client(settings):
    with TestClient(create_app(settings)) as client:
        yield client


@pytest.fixture
def valid_result():
    return {
        "schema_version": "1.0",
        "primary_category": "harassment",
        "secondary_categories": [],
        "risk_level": "moderate",
        "requires_additional_context": False,
        "summary_kk": "Хабарламада қорлау белгісі бар.",
        "explanation_kk": "Бұл сөз адамға ауыр тиюі мүмкін.",
        "flagged_segments": [
            {"text": "ақымақ", "category": "harassment", "explanation_kk": "Кемсітетін сөз."}
        ],
        "context_questions_kk": [],
        "recommendations_kk": ["Сенетін адамыңыздан қолдау сұраңыз."],
        "recommend_professional_support": False,
        "urgent_help_recommended": False,
    }
