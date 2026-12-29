from pydantic import BaseModel, Field, field_validator

MAX_MESSAGE_LENGTH = 5000



class AnalyzeRequest(BaseModel):
    message: str = Field(max_length=MAX_MESSAGE_LENGTH)

    
    @field_validator("message")
    @classmethod
    def must_not_be_blank(cls, value: str) -> str:
        if not value.strip():
            raise ValueError("Please paste a client request.")
        return value  