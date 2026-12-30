import os

from dotenv import load_dotenv
from google import genai
from google.genai import types

from backend.prompts import SYSTEM_PROMPT
from backend.schemas import AIAnalysis

load_dotenv()


class AnalysisError(Exception):
    """Raised when we cannot get a usable analysis."""



def analyze_message(message: str) -> AIAnalysis:
    try:
     client = genai.Client(
            api_key=os.getenv("GEMINI_API_KEY"),
            http_options=types.HttpOptions(timeout=90_000),  # milliseconds
        )
     response = client.models.generate_content(
            model=os.getenv("GEMINI_MODEL"),
            contents=message,
            config=types.GenerateContentConfig(
                system_instruction=SYSTEM_PROMPT,
                response_mime_type="application/json",
                response_json_schema=AIAnalysis.model_json_schema(),
                # Less internal reasoning, so a faster reply
                thinking_config=types.ThinkingConfig(thinking_level="low"),
            ),
        )
       
     return AIAnalysis.model_validate_json(response.text or "")
    except Exception as error:
        raise AnalysisError(f"{type(error).__name__}: {error}") from error


if __name__ == "__main__":
    sample = "Build a modern website quickly. I need three pages and will provide the content."
    print(analyze_message(sample).model_dump_json(indent=2))