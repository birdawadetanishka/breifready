import logging

from fastapi import FastAPI, HTTPException

from backend.analyzer import AnalysisError, analyze_message
from backend.schemas import AnalyzeRequest
from backend.validators import validate_evidence

logger = logging.getLogger("briefready")


app = FastAPI(title="BriefReady")



@app.get("/api/health")
def health_check():
    return {"status": "ok"}



@app.post("/api/analyze")
def analyze(request: AnalyzeRequest):
    try:
        analysis = analyze_message(request.message)
    except AnalysisError as error:
        logger.error("Analysis failed: %s", error)  # details stay on the server
        raise HTTPException(
            status_code=502,
            detail="The AI service could not complete the analysis. Please try again.",
        )

    checked, rejected_count = validate_evidence(analysis, request.message)

  
    if not (checked.confirmed or checked.unclear or checked.missing):
        raise HTTPException(
            status_code=502,
            detail="No verifiable findings were produced. Please try again.",
        )

    return {
        "original_message": request.message,
        **checked.model_dump(),
        "rejected_count": rejected_count,
    }