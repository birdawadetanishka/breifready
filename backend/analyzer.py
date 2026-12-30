import os

from dotenv import load_dotenv
from google import genai
from google.genai import errors,types

from backend.prompts import SYSTEM_PROMPT
from backend.schemas import AIAnalysis

load_dotenv()


class AnalysisError(Exception):
    """Raised when we cannot get a usable analysis."""



def analyze_message(message: str) -> AIAnalysis:
    models = [os.getenv("GEMINI_MODEL"), os.getenv("GEMINI_FALLBACK_MODEL")]
    last_error = "No model is configured."

    for model in filter(None, models):
        try:
            client = genai.Client(
                api_key=os.getenv("GEMINI_API_KEY"),
                http_options=types.HttpOptions(timeout=45_000),  # milliseconds
            )
            response = client.models.generate_content(
                model=model,
                contents=message,
                config=types.GenerateContentConfig(
                    system_instruction=SYSTEM_PROMPT,
                    response_mime_type="application/json",
                    response_json_schema=AIAnalysis.model_json_schema(),
                    thinking_config=types.ThinkingConfig(thinking_level="low"),
                ),
            )
            return AIAnalysis.model_validate_json(response.text or "")
        except errors.APIError as error:
            last_error = f"{model}: {error}"
            # Only busy, rate-limit and server errors are worth another model
            if error.code not in (429, 500, 503, 504):
                break
        except Exception as error:
            last_error = f"{model}: {type(error).__name__}: {error}"

    raise AnalysisError(last_error)

if __name__ == "__main__":
    sample = "Build a modern website quickly. I need three pages and will provide the content."
    print(analyze_message(sample).model_dump_json(indent=2))