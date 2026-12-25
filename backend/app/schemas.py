from __future__ import annotations

from typing import Any, Literal, Optional
from pydantic import BaseModel, Field

PhoneFlag = Literal["eligible", "answered", "opt-out"]
IntentType = Literal["prefer", "none", "opt-out", "unclear"]
EvalCaseId = Literal["clear", "noisy", "ambiguous", "out_of_scope"]


class HealthResponse(BaseModel):
    status: str = "ok"
    llm_provider: str
    model: str
    active_prompt_version: str
    db_path: str
    scheduler_running: bool


class PhoneNumberRow(BaseModel):
    id: int
    number: str
    flag: PhoneFlag
    last_called_at: Optional[str] = None


class CreateNumberPayload(BaseModel):
    number: str = Field(min_length=3, max_length=32)
    flag: PhoneFlag = "eligible"


class UpdateNumberFlagPayload(BaseModel):
    flag: PhoneFlag


class SchedulerStatus(BaseModel):
    running: bool
    last_run_at: Optional[str] = None
    next_run_at: Optional[str] = None
    daily_hour: int


class NumbersResponse(BaseModel):
    numbers: list[PhoneNumberRow]
    scheduler: SchedulerStatus


class DailyJobItem(BaseModel):
    id: Optional[int] = None
    number: str
    action: Literal["called", "skipped"]
    call_id: Optional[str] = None
    reason: str


class DailyJobRunResponse(BaseModel):
    run_id: str
    started_at: str
    called_count: int
    skipped_count: int
    results: list[DailyJobItem]


class ConversationTurn(BaseModel):
    role: Literal["user", "agent"]
    text: str
    timestamp: Optional[str] = None
    audio_base64: Optional[str] = None
    stt_duration_ms: Optional[int] = None
    llm_duration_ms: Optional[int] = None
    total_duration_ms: int = 0


class ExtractedIntent(BaseModel):
    phone: str = ""
    intent: IntentType = "unclear"
    make: str = ""
    body_type_or_model: str = ""
    budget: str = ""
    complete: bool = False


class SafetyCheckItem(BaseModel):
    rule: str
    passed: bool
    detail: Optional[str] = None


class SafetyGateResult(BaseModel):
    passed: bool
    reason: str
    checks: list[SafetyCheckItem] = Field(default_factory=list)


class DatabaseWriteResult(BaseModel):
    written: bool
    table: Optional[str] = None
    sql: Optional[str] = None
    row: Optional[dict[str, Any]] = None
    reason: str


class CallTrace(BaseModel):
    call_id: str
    number: str
    prompt_version: str
    status: Literal["active", "completed", "blocked"]
    transcript: list[ConversationTurn] = Field(default_factory=list)
    intent: Optional[ExtractedIntent] = None
    gate_result: SafetyGateResult
    db_result: DatabaseWriteResult
    eval_case: Optional[EvalCaseId] = None
    eval_passed: Optional[bool] = None
    failure_reason: Optional[str] = None
    created_at: str


class StartCallPayload(BaseModel):
    number: str
    prompt_version: Optional[str] = None


class StartCallResponse(BaseModel):
    allowed: bool
    call_id: str
    number: str
    prompt_version: str
    gate_result: SafetyGateResult
    opening_turn: Optional[ConversationTurn] = None
    trace: Optional[CallTrace] = None


class TurnResponse(BaseModel):
    call_id: str
    user_turn: ConversationTurn
    agent_turn: ConversationTurn
    should_end: bool
    safety_flags: list[str] = Field(default_factory=list)


class CallsListResponse(BaseModel):
    calls: list[CallTrace]


class PromptVersion(BaseModel):
    version: str
    content: str
    notes: str = ""
    fixed_cases: list[EvalCaseId] = Field(default_factory=list)
    broke_cases: list[EvalCaseId] = Field(default_factory=list)
    created_at: str


class PromptsResponse(BaseModel):
    active_version: str
    versions: list[PromptVersion]


class CreatePromptPayload(BaseModel):
    version: str = Field(min_length=2, max_length=24)
    content: str = Field(min_length=10)
    notes: str = ""
    fixed_cases: list[EvalCaseId] = Field(default_factory=list)
    broke_cases: list[EvalCaseId] = Field(default_factory=list)
    set_active: bool = True


class RunEvalPayload(BaseModel):
    prompt_version: Optional[str] = None


class EvalSummary(BaseModel):
    passed: int
    total: int
    avg_duration_ms: int


class EvalRunResult(BaseModel):
    run_id: str
    prompt_version: str
    created_at: str
    summary: EvalSummary
    cases: list[CallTrace]


class EvalVersionSummary(BaseModel):
    prompt_version: str
    passed: int
    total: int
    avg_duration_ms: int
    case_results: dict[EvalCaseId, bool]


class EvalLatestResponse(BaseModel):
    latest: Optional[EvalRunResult] = None
    history: list[EvalVersionSummary] = Field(default_factory=list)