from __future__ import annotations

import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from app.config import get_settings
from app.db import Database
from app.llm import LLMClient
from app.prompts import PromptStore
from app.service import VoiceAgentService


def main() -> None:
    prompt_version = sys.argv[1] if len(sys.argv) > 1 else None
    settings = get_settings()
    service = VoiceAgentService(Database(settings.db_path), PromptStore(settings.prompts_dir), LLMClient(settings))
    result = service.run_eval(prompt_version=prompt_version)

    print(f"=== Eval Run {result.run_id} | Prompt: {result.prompt_version} ===")
    print(f"Passed: {result.summary.passed}/{result.summary.total} | Avg latency: {result.summary.avg_duration_ms} ms\n")

    for c in result.cases:
        status = "PASS" if c.eval_passed else "FAIL"
        print(f"[{status}] {c.eval_case} ({c.number})")
        print(f"  Intent: {c.intent.model_dump() if c.intent else None}")
        print(f"  Gate:   {'PASS' if c.gate_result.passed else 'BLOCKED'} - {c.gate_result.reason}")
        print(f"  DB:     written={c.db_result.written} - {c.db_result.reason}")
        if c.failure_reason:
            print(f"  Failure: {c.failure_reason}")
        print()

    out_path = Path(__file__).resolve().parent.parent / "last_eval_traces.json"
    out_path.write_text(json.dumps(result.model_dump(), indent=2, ensure_ascii=False), encoding="utf-8")
    print(f"Saved full traces to: {out_path}")


if __name__ == "__main__":
    main()