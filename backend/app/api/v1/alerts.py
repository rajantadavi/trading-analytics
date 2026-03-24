from datetime import datetime, timezone

from fastapi import APIRouter, HTTPException, status
from sqlalchemy import delete, select

from app.core.deps import CurrentUser, DBDep, RedisDep
from app.models.alert import Alert
from app.schemas.alerts import AlertOut, CreateAlert
from app.services.alerts import AlertEvaluator
from app.services.indicators import IndicatorService
from app.services.market_data import AlphaVantageService

router = APIRouter(prefix="/alerts", tags=["alerts"])

_evaluator = AlertEvaluator()
_indicator_svc = IndicatorService()


@router.get("", response_model=list[AlertOut])
async def list_alerts(current_user: CurrentUser, db: DBDep) -> list[Alert]:
    """Return all alerts for the current user."""
    result = await db.execute(
        select(Alert)
        .where(Alert.user_id == current_user.id)
        .order_by(Alert.created_at.desc())
    )
    return list(result.scalars().all())


@router.post("", response_model=AlertOut, status_code=status.HTTP_201_CREATED)
async def create_alert(
    body: CreateAlert, current_user: CurrentUser, db: DBDep
) -> Alert:
    """Create a new threshold alert for the current user."""
    alert = Alert(
        user_id=current_user.id,
        symbol=body.symbol.upper(),
        metric=body.metric,
        operator=body.operator,
        threshold=body.threshold,
    )
    db.add(alert)
    await db.commit()
    await db.refresh(alert)
    return alert


@router.delete("/{alert_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_alert(alert_id: str, current_user: CurrentUser, db: DBDep) -> None:
    """Delete an alert owned by the current user."""
    result = await db.execute(
        delete(Alert).where(
            Alert.id == alert_id,
            Alert.user_id == current_user.id,
        )
    )
    if result.rowcount == 0:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Alert not found"
        )
    await db.commit()


@router.get("/{alert_id}/status", response_model=AlertOut)
async def check_alert_status(
    alert_id: str, current_user: CurrentUser, db: DBDep, redis: RedisDep
) -> Alert:
    """
    Evaluate the alert condition against current market data and update
    `triggered_at` if the condition is met for the first time.
    """
    result = await db.execute(
        select(Alert).where(Alert.id == alert_id, Alert.user_id == current_user.id)
    )
    alert = result.scalar_one_or_none()
    if not alert:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Alert not found"
        )

    # Fetch current data to evaluate condition
    market_svc = AlphaVantageService(redis)
    try:
        bars = await market_svc.get_ohlcv(alert.symbol, "5min")
        indicators = _indicator_svc.compute(bars, ["rsi", "macd"], alert.symbol, "5min")
    except Exception:
        # Return the alert as-is if data is unavailable
        return alert

    triggered = _evaluator.evaluate(alert, bars, indicators)
    if triggered and alert.triggered_at is None:
        alert.triggered_at = datetime.now(timezone.utc)
        await db.commit()
        await db.refresh(alert)

    return alert
