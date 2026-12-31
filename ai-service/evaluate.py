"""
Generates a synthetic labeled transaction dataset and computes Table 5.2 metrics:
Precision, Recall, F1-Score, PR-AUC, and False Positive Rate.
"""

from datetime import datetime, timedelta
import json
import numpy as np
from sklearn.metrics import (
    average_precision_score,
    confusion_matrix,
    f1_score,
    precision_score,
    recall_score,
)

from detector import cluster_recurring_amounts, score_single_transaction


def run_evaluation():
    rng = np.random.default_rng(42)
    y_true = []
    y_pred = []
    y_scores = []

    # 120 normal recurring charges + 30 anomalous / price-hike charges
    for i in range(150):
        baseline = list(rng.normal(loc=15.99, scale=0.15, size=5))
        is_anomaly = i >= 120
        if is_anomaly:
            amount = float(rng.choice([29.99, 49.99, 99.00]))
            days = int(rng.choice([3, 30, 45]))
        else:
            amount = float(rng.normal(loc=15.99, scale=0.2))
            days = 30

        res = score_single_transaction(amount, baseline, days_since_last=days)
        y_true.append(1 if is_anomaly else 0)
        y_pred.append(1 if (res["isAnomaly"] or res["isPriceIncrease"]) else 0)
        y_scores.append(res["anomalyScore"])

    tn, fp, fn, tp = confusion_matrix(y_true, y_pred).ravel()
    fpr = fp / (fp + tn) if (fp + tn) > 0 else 0.0

    # Recurring subscription clustering check (DBSCAN)
    sub_amounts = [15.99, 15.99, 15.99, 16.05]
    labels = cluster_recurring_amounts(sub_amounts)
    sub_cluster_ok = all(lbl != -1 for lbl in labels)

    metrics = {
        "anomaly_precision": round(float(precision_score(y_true, y_pred)), 4),
        "anomaly_recall": round(float(recall_score(y_true, y_pred)), 4),
        "anomaly_f1": round(float(f1_score(y_true, y_pred)), 4),
        "anomaly_pr_auc": round(float(average_precision_score(y_true, y_scores)), 4),
        "anomaly_false_positive_rate": round(float(fpr), 4),
        "dbscan_recurring_cluster_ok": sub_cluster_ok,
        "samples_evaluated": len(y_true),
    }
    print(json.dumps(metrics, indent=2))
    return metrics


if __name__ == "__main__":
    run_evaluation()
