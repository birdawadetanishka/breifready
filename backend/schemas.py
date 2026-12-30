from typing import Literal

from pydantic import BaseModel, Field, field_validator

MAX_MESSAGE_LENGTH = 5000



class AnalyzeRequest(BaseModel):
    message: str = Field(max_length=MAX_MESSAGE_LENGTH)

  
    @field_validator("message")
    @classmethod
    def must_not_be_blank(cls, value: str) -> str:
        if not value.strip():
            raise ValueError("Please paste a client request.")
        return value  # unchanged, so the original wording is preserved



class Finding(BaseModel):
    title: str = Field(min_length=1)
    detail: str = Field(min_length=1)
    evidence: list[str] = Field(min_length=1)


class ConfirmedFinding(Finding):
    kind: Literal["deliverable", "feature", "constraint", "responsibility", "exclusion"]


class UnclearFinding(Finding):
    reason: str = Field(min_length=1)


class MissingFinding(BaseModel):
    title: str = Field(min_length=1)
    detail: str = Field(min_length=1)
    reason: str = Field(min_length=1)


class Question(BaseModel):
    question: str = Field(min_length=1)
    priority: Literal["high", "medium", "low"]
    related_to: str = Field(min_length=1) 



class AIAnalysis(BaseModel):
    confirmed: list[ConfirmedFinding]
    unclear: list[UnclearFinding]
    missing: list[MissingFinding]
    questions: list[Question]