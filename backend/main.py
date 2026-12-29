from fastapi import FastAPI


app = FastAPI(title="BriefReady")



@app.get("/api/health")
def health_check():
    return {"status": "ok"}