"""
NeuroPay AI Detection Engine
- DBSCAN clustering on transaction amounts + interval analysis for recurring subscriptions
- Isolation Forest anomaly scoring + 5% price-increase check for abnormal charges
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime
from typing import Any, Dict, List, Optional
import numpy as np
from sklearn.cluster import DBSCAN
from sklearn.ensemble import IsolationForest


PRICE_INCREASE_THRESHOLD = 0.05  # 5%
UNUSED_AFTER_DAYS = 45


@dataclass
class DetectedSubscription:
    merchant_id: Optional[int]
    merchant_name: str
    billing_cycle: str  # MONTHLY | YEARLY | WEEKLY
    latest_amount: float
    previous_amount: float
    price_increased: bool
    price_increase_pct: float
    days_since_last_charge: int
    is_new_pattern: bool
    is_unused: bool


def _parse_dt(value: str) -> datetime:
    return datetime.fromisoformat(value.replace("Z", "+00:00")).replace(tzinfo=None)


def infer_billing_cycle(dates: List[datetime]) -> str:
    if len(dates) < 2:
        return "MONTHLY"
    sorted_dates = sorted(dates, reverse=True)
    gaps = [
        max(1, (sorted_dates[i] - sorted_dates[i + 1]).days)
        for i in range(len(sorted_dates) - 1)
    ]
    median_gap = float(np.median(gaps))
    if median_gap >= 300:
        return "YEARLY"
    if median_gap <= 10:
        return "WEEKLY"
    return "MONTHLY"


def cluster_recurring_amounts(amounts: List[float]) -> List[int]:
    """
    Uses DBSCAN on normalized amounts so small rounding/tax jitter stays in one cluster,
    while large outliers are isolated as noise (-1).
    """
    if len(amounts) < 2:
        return [-1] * len(amounts)
    median_amt = max(float(np.median(amounts)), 1.0)
    scaled = np.array([[a / median_amt] for a in amounts], dtype=float)
    model = DBSCAN(eps=0.12, min_samples=2)
    return model.fit_predict(scaled).tolist()


def detect_subscriptions_and_anomalies(
    transactions: List[Dict[str, Any]],
    now: Optional[datetime] = None,
) -> Dict[str, Any]:
    """
    Full scan across a user's transactions grouped by merchant.
    Returns detected subscriptions and anomaly/fraud/price-hike alerts.
    """
    now = now or datetime.utcnow()
    by_merchant: Dict[str, List[Dict[str, Any]]] = {}
    for tx in transactions:
        key = str(tx.get("merchantId") or tx.get("merchantName") or "UNKNOWN")
        by_merchant.setdefault(key, []).append(tx)

    subscriptions: List[Dict[str, Any]] = []
    alerts: List[Dict[str, Any]] = []

    for _, group in by_merchant.items():
        group.sort(key=lambda t: _parse_dt(t["transactionDate"]), reverse=True)
        merchant_name = group[0].get("merchantName", "Unknown")
        merchant_id = group[0].get("merchantId")

        if len(group) == 1:
            tx = group[0]
            alerts.append(
                {
                    "type": "FRAUD",
                    "severity": "HIGH",
                    "merchantId": merchant_id,
                    "merchantName": merchant_name,
                    "amount": float(tx["amount"]),
                    "title": "Suspicious charge detected",
                    "description": (
                        f"An unrecognized merchant '{merchant_name}' charged "
                        f"${float(tx['amount']):.2f} — no recurring subscription history."
                    ),
                }
            )
            continue

        amounts = [float(t["amount"]) for t in group]
        dates = [_parse_dt(t["transactionDate"]) for t in group]
        labels = cluster_recurring_amounts(amounts)

        latest_amt = amounts[0]
        prev_amt = amounts[1]
        cycle = infer_billing_cycle(dates)
        days_since_last = max(0, (now - dates[0]).days)
        days_span = max(0, (now - dates[-1]).days)

        pct_change = ((latest_amt - prev_amt) / prev_amt) if prev_amt > 0 else 0.0
        price_increased = pct_change >= PRICE_INCREASE_THRESHOLD

        # Isolation Forest check when enough history exists
        iso_anomaly = False
        if len(amounts) >= 3:
            features = np.array(
                [
                    [
                        a / max(float(np.median(amounts[1:])), 1.0),
                        (dates[i] - dates[i + 1]).days if i + 1 < len(dates) else 30,
                    ]
                    for i, a in enumerate(amounts)
                ],
                dtype=float,
            )
            iso = IsolationForest(contamination=0.15, random_state=42)
            preds = iso.fit_predict(features)
            iso_anomaly = int(preds[0]) == -1 and pct_change > 0.25

        subscriptions.append(
            {
                "merchantId": merchant_id,
                "merchantName": merchant_name,
                "billingCycle": cycle,
                "amount": latest_amt,
                "status": "FLAGGED" if (price_increased or iso_anomaly) else "ACTIVE",
                "clusterLabel": labels[0],
            }
        )

        if price_increased or iso_anomaly:
            alerts.append(
                {
                    "type": "PRICE_INCREASE",
                    "severity": "HIGH",
                    "merchantId": merchant_id,
                    "merchantName": merchant_name,
                    "amount": latest_amt,
                    "title": "Price increase detected",
                    "description": (
                        f"{merchant_name} increased from ${prev_amt:.2f} to "
                        f"${latest_amt:.2f}/mo — a {round(pct_change * 100)}% hike."
                    ),
                }
            )
        elif days_since_last > UNUSED_AFTER_DAYS:
            alerts.append(
                {
                    "type": "UNUSED",
                    "severity": "MEDIUM",
                    "merchantId": merchant_id,
                    "merchantName": merchant_name,
                    "amount": latest_amt,
                    "title": "Unused subscription",
                    "description": (
                        f"You haven't been charged for {merchant_name} in "
                        f"{days_since_last} days. Consider pausing."
                    ),
                }
            )

        if days_span <= 40:
            alerts.append(
                {
                    "type": "NEW_DETECTED",
                    "severity": "LOW",
                    "merchantId": merchant_id,
                    "merchantName": merchant_name,
                    "amount": latest_amt,
                    "title": "New subscription detected",
                    "description": (
                        f"AI detected a new recurring charge from {merchant_name} "
                        f"(${latest_amt:.2f}/{cycle.lower()})."
                    ),
                }
            )

    return {"subscriptions": subscriptions, "alerts": alerts}


def score_single_transaction(
    amount: float,
    baseline_amounts: List[float],
    days_since_last: int,
    expected_interval_days: int = 30,
) -> Dict[str, Any]:
    """
    Scores one incoming transaction using Isolation Forest + 5% price-hike rule.
    """
    if not baseline_amounts:
        return {
            "isAnomaly": True,
            "isPriceIncrease": False,
            "anomalyScore": 0.92,
            "reason": "UNRECOGNIZED_MERCHANT",
        }

    median_amt = max(float(np.median(baseline_amounts)), 1.0)
    ratio = amount / median_amt
    interval_diff = abs(days_since_last - expected_interval_days)
    pct_change = (amount - median_amt) / median_amt
    is_price_hike = pct_change >= PRICE_INCREASE_THRESHOLD

    if len(baseline_amounts) >= 3 and float(np.std(baseline_amounts)) > 1e-6:
        train = np.array(
            [[b / median_amt, 0.0] for b in baseline_amounts],
            dtype=float,
        )
        iso = IsolationForest(contamination=0.1, random_state=42)
        iso.fit(train)
        pred = int(iso.predict(np.array([[ratio, float(interval_diff)]]))[0])
        raw_score = 0.5 - float(iso.decision_function(np.array([[ratio, float(interval_diff)]]))[0])
        norm_score = min(1.0, max(0.0, raw_score))
        is_anomaly = (pred == -1 and ratio >= 1.25) or ratio >= 1.5
    else:
        norm_score = min(1.0, max(0.0, abs(ratio - 1.0) / 1.5))
        is_anomaly = ratio >= 1.5 or (ratio >= 1.25 and interval_diff >= 15)

    return {
        "isAnomaly": bool(is_anomaly),
        "isPriceIncrease": bool(is_price_hike),
        "anomalyScore": round(norm_score, 4),
        "reason": "PRICE_HIKE" if is_price_hike else ("ANOMALOUS_AMOUNT" if is_anomaly else "NORMAL"),
    }
