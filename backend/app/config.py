from __future__ import annotations

import os
from dataclasses import dataclass
from pathlib import Path

from dotenv import load_dotenv

BACKEND_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BACKEND_DIR / ".env")


def _resolve_path(raw: str, default: Path) -> Path:
    if not raw or not raw.strip():
        return default
    p = Path(raw.strip())
    if not p.is_absolute():
        p = (BACKEND_DIR / p).resolve()
    return p


@dataclass(frozen=True)
class Settings:
    llm_provider: str
    gemini_api_key: str
    gemini_model: str
    llm_base_url: str
    llm_api_key: str
    llm_model: str
    stt_model: str
    db_path: Path
    prompts_dir: Path
    frontend_dist: Path
    daily_job_hour: int
    scheduler_enabled: bool
    offline_fallback: bool

    @property
    def active_model(self) -> str:
        if self.llm_provider == "gemini":
            return self.gemini_model
        return self.llm_model


def get_settings() -> Settings:
    provider = os.getenv("LLM_PROVIDER", "gemini").strip().lower()
    if provider not in {"gemini", "openai_compat"}:
        provider = "gemini"

    return Settings(
        llm_provider=provider,
        gemini_api_key=os.getenv("GEMINI_API_KEY", "").strip(),
        gemini_model=os.getenv("GEMINI_MODEL", "gemini-2.5-flash").strip(),
        llm_base_url=os.getenv("LLM_BASE_URL", "https://api.gapgpt.ir/v1").strip().rstrip("/"),
        llm_api_key=os.getenv("LLM_API_KEY", "").strip(),
        llm_model=os.getenv("LLM_MODEL", "gpt-4o-mini").strip(),
        stt_model=os.getenv("STT_MODEL", "whisper-1").strip(),
        db_path=_resolve_path(os.getenv("DB_PATH", ""), BACKEND_DIR.parent / "data" / "app.db"),
        prompts_dir=_resolve_path(os.getenv("PROMPTS_DIR", ""), BACKEND_DIR.parent / "prompts"),
        frontend_dist=_resolve_path(os.getenv("FRONTEND_DIST", ""), BACKEND_DIR.parent / "frontend" / "dist"),
        daily_job_hour=max(0, min(23, int(os.getenv("DAILY_JOB_HOUR", "10")))),
        scheduler_enabled=os.getenv("SCHEDULER_ENABLED", "true").strip().lower() in {"1", "true", "yes"},
        offline_fallback=os.getenv("OFFLINE_FALLBACK", "false").strip().lower() in {"1", "true", "yes"},
    )