from datetime import datetime, timedelta
from detector import (
    cluster_recurring_amounts,
    detect_subscriptions_and_anomalies,
    infer_billing_cycle,
    score_single_transaction,
)


def test_dbscan_groups_steady_recurring_charges():
    labels = cluster_recurring_amounts([15.99, 15.99, 15.99, 16.05])
    assert all(lbl == 0 for lbl in labels)


def test_infer_billing_cycle_monthly_and_yearly():
    now = datetime(2026, 12, 1)
    monthly = [now, now - timedelta(days=30), now - timedelta(days=60)]
    yearly = [now, now - timedelta(days=365)]
    assert infer_billing_cycle(monthly) == "MONTHLY"
    assert infer_billing_cycle(yearly) == "YEARLY"


def test_detect_flags_fraud_and_price_hike():
    now = datetime(2026, 12, 1)
    txs = [
        {"merchantId": 1, "merchantName": "Netflix", "amount": 15.99, "transactionDate": (now - timedelta(days=60)).isoformat()},
        {"merchantId": 1, "merchantName": "Netflix", "amount": 15.99, "transactionDate": (now - timedelta(days=30)).isoformat()},
        {"merchantId": 1, "merchantName": "Netflix", "amount": 22.99, "transactionDate": now.isoformat()},
        {"merchantId": 99, "merchantName": "XZMedia", "amount": 49.99, "transactionDate": now.isoformat()},
    ]
    res = detect_subscriptions_and_anomalies(txs, now=now)
    types = {a["type"] for a in res["alerts"]}
    assert "PRICE_INCREASE" in types
    assert "FRAUD" in types


def test_score_single_transaction_normal_vs_spike():
    normal = score_single_transaction(15.99, [15.99, 15.99, 15.99, 15.99], days_since_last=30)
    spike = score_single_transaction(45.00, [15.99, 15.99, 15.99, 15.99], days_since_last=5)
    assert normal["isPriceIncrease"] is False
    assert spike["isPriceIncrease"] is True
    assert spike["isAnomaly"] is True
