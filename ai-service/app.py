from typing import List, Optional
from fastapi import FastAPI
from pydantic import BaseModel

from detector import detect_subscriptions_and_anomalies, score_single_transaction

app = FastAPI(title="NeuroPay AI Detection Service", version="1.0.0")


class TransactionInput(BaseModel):
    merchantId: Optional[int] = None
    merchantName: str
    amount: float
    transactionDate: str


class DetectRequest(BaseModel):
    transactions: List[TransactionInput]


class ScoreAnomalyRequest(BaseModel):
    amount: float
    baselineAmounts: List[float]
    daysSinceLast: int = 30
    expectedIntervalDays: int = 30


@app.get("/health")
def health():
    return {"status": "ok", "models": ["DBSCAN", "IsolationForest"]}


@app.post("/detect")
def detect(req: DetectRequest):
    payload = [t.model_dump() for t in req.transactions]
    return detect_subscriptions_and_anomalies(payload)


@app.post("/score-anomaly")
def score_anomaly(req: ScoreAnomalyRequest):
    return score_single_transaction(
        amount=req.amount,
        baseline_amounts=req.baselineAmounts,
        days_since_last=req.daysSinceLast,
        expected_interval_days=req.expectedIntervalDays,
    )
