"""
Unit tests for Pydantic schemas — pure data validation, no I/O required.
"""

import pytest
from pydantic import ValidationError


class TestCreateAlertSchema:
    def test_valid_price_alert(self) -> None:
        from app.schemas.alerts import CreateAlert

        alert = CreateAlert(
            symbol="AAPL", metric="price", operator="gt", threshold=180.0
        )
        assert alert.symbol == "AAPL"
        assert alert.metric == "price"
        assert alert.operator == "gt"
        assert alert.threshold == 180.0

    def test_valid_rsi_alert(self) -> None:
        from app.schemas.alerts import CreateAlert

        alert = CreateAlert(symbol="TSLA", metric="rsi", operator="lt", threshold=30.0)
        assert alert.metric == "rsi"

    def test_rejects_unknown_metric(self) -> None:
        from app.schemas.alerts import CreateAlert

        with pytest.raises(ValidationError):
            CreateAlert(
                symbol="AAPL", metric="unknown", operator="gt", threshold=100.0
            )  # pyright: ignore[reportArgumentType]

    def test_rejects_unknown_operator(self) -> None:
        from app.schemas.alerts import CreateAlert

        with pytest.raises(ValidationError):
            CreateAlert(
                symbol="AAPL", metric="price", operator="gte", threshold=100.0
            )  # pyright: ignore[reportArgumentType]


class TestInsightResponseSchema:
    def test_empty_insights(self) -> None:
        from app.schemas.insights import InsightResponse

        response = InsightResponse(symbol="AAPL", insights=[])
        assert response.insights == []
        assert response.symbol == "AAPL"

    def test_insight_item_fields(self) -> None:
        from app.schemas.insights import Insight, InsightResponse

        insight = Insight(
            category="RSI",
            observation="RSI is at 72, above overbought threshold.",
            severity="warning",
        )
        response = InsightResponse(symbol="AAPL", insights=[insight])
        assert len(response.insights) == 1
        assert response.insights[0].category == "RSI"

    def test_rejects_unknown_severity(self) -> None:
        from app.schemas.insights import Insight

        with pytest.raises(ValidationError):
            Insight(
                category="RSI", observation="test", severity="critical"
            )  # pyright: ignore[reportArgumentType]
