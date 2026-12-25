from __future__ import annotations

import sqlite3
from contextlib import asynccontextmanager
from typing import Optional

from apscheduler.schedulers.background import BackgroundScheduler
from apscheduler.triggers.cron import CronTrigger
from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from .config import get_settings
from .db import Database
from .llm import LLMClient
from .prompts import PromptStore
from .schemas import (
    CallTrace,
    CallsListResponse,
    CreateNumberPayload,
    CreatePromptPayload,
    DailyJobRunResponse,
    EvalLatestResponse,
    EvalRunResult,
    HealthResponse,
    NumbersResponse,
    PhoneNumberRow,
    PromptVersion,
    PromptsResponse,
    RunEvalPayload,
    SchedulerStatus,
    StartCallPayload,
    StartCallResponse,
    TurnResponse,
    UpdateNumberFlagPayload,
)
from .service import VoiceAgentService
from .tts import synthesize_mp3_data_url

settings = get_settings()
db = Database(settings.db_path)
prompts = PromptStore(settings.prompts_dir)
llm = LLMClient(settings)
service = VoiceAgentService(db, prompts, llm)
scheduler = BackgroundScheduler(timezone="UTC")


def _get_scheduler_status() -> SchedulerStatus:
    job = scheduler.get_job("daily_car_preference_job") if scheduler.running else None
    next_run = job.next_run_time.isoformat() if job and job.next_run_time else None
    return SchedulerStatus(
        running=bool(scheduler.running),
        last_run_at=db.get_state("last_daily_job_run_at"),
        next_run_at=next_run,
        daily_hour=settings.daily_job_hour,
    )


@asynccontextmanager
async def lifespan(_app: FastAPI):
    if settings.scheduler_enabled and not scheduler.running:
        scheduler.add_job(
            service.run_daily_job,
            trigger=CronTrigger(hour=settings.daily_job_hour, minute=0),
            id="daily_car_preference_job",
            replace_existing=True,
        )
        scheduler.start()
    yield
    if scheduler.running:
        scheduler.shutdown(wait=False)


app = FastAPI(title="Daily Car-Preference Outbound Voice Agent", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/health", response_model=HealthResponse)
def health() -> HealthResponse:
    return HealthResponse(
        status="ok",
        llm_provider=settings.llm_provider,
        model=settings.active_model,
        active_prompt_version=prompts.active_version(),
        db_path=str(settings.db_path),
        scheduler_running=bool(scheduler.running),
    )


@app.get("/api/numbers", response_model=NumbersResponse)
def list_numbers() -> NumbersResponse:
    return NumbersResponse(numbers=db.list_numbers(), scheduler=_get_scheduler_status())


@app.post("/api/numbers", response_model=PhoneNumberRow)
def create_number(payload: CreateNumberPayload) -> PhoneNumberRow:
    try:
        return db.add_number(payload.number, payload.flag)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    except sqlite3.IntegrityError:
        raise HTTPException(status_code=409, detail="Phone number already exists")


@app.patch("/api/numbers/{row_id}", response_model=PhoneNumberRow)
def update_number_flag(row_id: int, payload: UpdateNumberFlagPayload) -> PhoneNumberRow:
    updated = db.update_number_flag(row_id, payload.flag)
    if updated is None:
        raise HTTPException(status_code=404, detail="Phone number not found")
    return updated


@app.post("/api/daily-job/run", response_model=DailyJobRunResponse)
def trigger_daily_job() -> DailyJobRunResponse:
    return service.run_daily_job()


@app.post("/api/calls/start", response_model=StartCallResponse)
def start_call(payload: StartCallPayload) -> StartCallResponse:
    try:
        return service.start_call(payload.number, payload.prompt_version)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))


@app.post("/api/calls/{call_id}/turn", response_model=TurnResponse)
async def call_turn(
    call_id: str,
    audio: Optional[UploadFile] = File(default=None),
    transcript_override: Optional[str] = Form(default=None),
) -> TurnResponse:
    audio_bytes: Optional[bytes] = None
    filename = "recording.webm"
    content_type = "audio/webm"
    if audio is not None:
        audio_bytes = await audio.read()
        filename = audio.filename or filename
        content_type = audio.content_type or content_type
    try:
        turn_resp = service.process_turn(
            call_id,
            audio_bytes=audio_bytes,
            filename=filename,
            content_type=content_type,
            transcript_override=transcript_override,
        )
        audio_url = await synthesize_mp3_data_url(turn_resp.agent_turn.text)
        if audio_url:
            turn_resp.agent_turn.audio_base64 = audio_url
            t_saved = db.get_call_trace(call_id)
            if t_saved and t_saved.transcript:
                t_saved.transcript[-1].audio_base64 = audio_url
                db.save_call_trace(t_saved)
        return turn_resp
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc))
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    except RuntimeError as exc:
        raise HTTPException(status_code=503, detail=str(exc))
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"LLM upstream error: {type(exc).__name__}: {exc}")


@app.post("/api/calls/{call_id}/end", response_model=CallTrace)
def end_call(call_id: str) -> CallTrace:
    try:
        return service.end_call(call_id)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc))
    except RuntimeError as exc:
        raise HTTPException(status_code=503, detail=str(exc))
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"LLM upstream error: {type(exc).__name__}: {exc}")


@app.get("/api/calls", response_model=CallsListResponse)
def list_calls() -> CallsListResponse:
    return CallsListResponse(calls=db.list_call_traces())


@app.get("/api/calls/{call_id}", response_model=CallTrace)
def get_call(call_id: str) -> CallTrace:
    trace = db.get_call_trace(call_id)
    if trace is None:
        raise HTTPException(status_code=404, detail="Call not found")
    return trace


@app.get("/api/prompts", response_model=PromptsResponse)
def list_prompts() -> PromptsResponse:
    active, versions = prompts.list_versions()
    return PromptsResponse(active_version=active, versions=versions)


@app.post("/api/prompts", response_model=PromptVersion)
def create_prompt(payload: CreatePromptPayload) -> PromptVersion:
    try:
        return prompts.create_version(payload)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))


@app.post("/api/prompts/{version}/activate")
def activate_prompt(version: str) -> dict[str, str]:
    try:
        active = prompts.activate_version(version)
        return {"active_version": active}
    except ValueError as exc:
        raise HTTPException(status_code=404, detail=str(exc))


@app.post("/api/eval/run", response_model=EvalRunResult)
def run_eval(payload: RunEvalPayload) -> EvalRunResult:
    try:
        return service.run_eval(payload.prompt_version)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    except RuntimeError as exc:
        raise HTTPException(status_code=503, detail=str(exc))
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"LLM upstream error: {type(exc).__name__}: {exc}")


@app.get("/api/eval/latest", response_model=EvalLatestResponse)
def get_latest_eval() -> EvalLatestResponse:
    latest, history = db.get_latest_eval_and_history()
    return EvalLatestResponse(latest=latest, history=history)


# Serve built React frontend in single-container production mode
if settings.frontend_dist.exists():
    assets_dir = settings.frontend_dist / "assets"
    if assets_dir.exists():
        app.mount("/assets", StaticFiles(directory=str(assets_dir)), name="assets")

    @app.get("/{full_path:path}")
    def serve_spa(full_path: str):
        if full_path.startswith("api/"):
            raise HTTPException(status_code=404, detail="API endpoint not found")
        target = settings.frontend_dist / full_path
        if full_path and target.is_file():
            return FileResponse(str(target))
        return FileResponse(str(settings.frontend_dist / "index.html"))