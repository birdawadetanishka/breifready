from fastapi import FastAPI, HTTPException

from backend.schemas import AnalyzeRequest

app = FastAPI(title="BriefReady")


@app.get("/api/health")
def health_check():
    return {"status": "ok"}



@app.post("/api/analyze")
def analyze(request: AnalyzeRequest):
    
    raise HTTPException(status_code=501, detail="AI analysis is not connected yet.")