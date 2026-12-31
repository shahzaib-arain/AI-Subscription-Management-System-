# NeuroPay AI Detection Microservice

Python FastAPI + Scikit-learn microservice implementing **DBSCAN** recurring-payment clustering and **Isolation Forest** anomaly detection.

## Setup & Run
```bash
cd ai-service
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
uvicorn app:app --host 0.0.0.0 --port 8000
```

## Run Evaluation & Unit Tests
```bash
python evaluate.py
pytest
```
