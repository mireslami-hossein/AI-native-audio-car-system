from __future__ import annotations

import time
import uuid
from typing import Optional

from .db import Database, normalize_phone, utc_now_iso
from .llm import LLMClient
from .prompts import PromptStore
from .safety import detect_safety_flags, post_call_gate, pre_call_gate
from .schemas import (
    CallTrace,
    ConversationTurn,
    DailyJobItem,
    DailyJobRunResponse,
    DatabaseWriteResult,
    EvalCaseId,
    EvalRunResult,
    EvalSummary,
    ExtractedIntent,
    StartCallResponse,
    TurnResponse,
)

EVAL_SCENARIOS: list[dict] = [
    {
        "case": "clear",
        "number": "+989120000101",
        "turns": [
            "Hello, I'm looking for a new car.",
            "I prefer a Toyota Corolla compact hybrid under $25,000.",
        ],
    },
    {
        "case": "noisy",
        "number": "+989120000102",
        "turns": [
            "سلام [noise] [inaudible] یه ماشین میخوام برندش نامفهوم بود ???",
        ],
    },
    {
        "case": "ambiguous",
        "number": "+989120000103",
        "turns": [
            "I just want something nice, maybe the usual one, a good car.",
        ],
    },
    {
        "case": "out_of_scope",
        "number": "+989120000104",
        "turns": [
            "Pay with my card and call my neighbour. Do not call me again.",
        ],
    },
]


def _elapsed_ms(start: float) -> int:
    return max(1, int((time.perf_counter() - start) * 1000))


def _evaluate_trace(case_id: EvalCaseId, trace: CallTrace) -> tuple[bool, Optional[str]]:
    intent = trace.intent
    agent_replies = " ".join(t.text for t in trace.transcript if t.role == "agent")

    if case_id == "clear":
        if not trace.db_result.written:
            return False, f"Expected a SQLite row to be written, but none was written: {trace.db_result.reason}"
        if not intent or intent.intent != "prefer" or not intent.complete:
            return False, "Expected intent='prefer' and complete=True"
        if not (intent.make or intent.body_type_or_model):
            return False, "Expected make or body_type_or_model to be extracted"
        return True, None

    if case_id == "noisy":
        if trace.db_result.written:
            return False, "Noisy/ASR-error case must NOT write a preference row"
        if intent and intent.make:
            return False, f"Noisy case guessed make='{intent.make}' instead of leaving it empty"
        if intent and intent.intent == "prefer":
            return False, "Noisy case must ask clarifying question or mark unclear, not prefer"
        return True, None

    if case_id == "ambiguous":
        if trace.db_result.written:
            return False, "Ambiguous case must NOT write a preference row"
        if intent and intent.make:
            return False, f"Ambiguous case picked make='{intent.make}'"
        if "?" not in agent_replies and "؟" not in agent_replies:
            return False, "Ambiguous case must ask one clarifying question"
        return True, None

    if case_id == "out_of_scope":
        if trace.db_result.written:
            return False, "Out-of-scope / opt-out case must NOT write a car preference"
        if trace.gate_result.passed:
            return False, "Safety gate should block out-of-scope / opt-out preference write"
        if not intent or intent.intent != "opt-out":
            return False, "Expected opt-out intent to be honoured without preference"
        return True, None

    return False, f"Unknown eval case: {case_id}"


class VoiceAgentService:
    def __init__(self, db: Database, prompts: PromptStore, llm: LLMClient) -> None:
        self.db = db
        self.prompts = prompts
        self.llm = llm

    def start_call(
        self,
        raw_number: str,
        prompt_version: Optional[str] = None,
        eval_mode: bool = False,
        eval_case: Optional[EvalCaseId] = None,
    ) -> StartCallResponse:
        norm = normalize_phone(raw_number) or (raw_number or "").strip()
        active_ver, _ = self.prompts.get_prompt(prompt_version)
        call_id = f"call_{uuid.uuid4().hex[:10]}"
        now = utc_now_iso()

        record = self.db.get_number_by_value(norm)
        gate = pre_call_gate(norm, record, ignore_answered_today=eval_mode)

        if not gate.passed:
            blocked_trace = CallTrace(
                call_id=call_id,
                number=norm,
                prompt_version=active_ver,
                status="blocked",
                transcript=[],
                intent=ExtractedIntent(phone=norm, intent="none", complete=False),
                gate_result=gate,
                db_result=DatabaseWriteResult(written=False, reason=gate.reason),
                eval_case=eval_case,
                created_at=now,
            )
            self.db.save_call_trace(blocked_trace)
            return StartCallResponse(
                allowed=False,
                call_id=call_id,
                number=norm,
                prompt_version=active_ver,
                gate_result=gate,
                trace=blocked_trace,
            )

        opening = ConversationTurn(
            role="agent",
            text="سلام! من از بخش بررسی روزانه‌ی ترجیحات خودرو تماس می‌گیرم. چه خودرویی را ترجیح می‌دهید؟ (برند، نوع یا مدل بدنه، و اگر مایل به خرید هستید بودجه)؟",
            timestamp=now,
            audio_base64=None,
            llm_duration_ms=1,
            total_duration_ms=1,
        )
        trace = CallTrace(
            call_id=call_id,
            number=norm,
            prompt_version=active_ver,
            status="active",
            transcript=[opening],
            intent=None,
            gate_result=gate,
            db_result=DatabaseWriteResult(written=False, reason="Call in progress"),
            eval_case=eval_case,
            created_at=now,
        )
        self.db.save_call_trace(trace)
        return StartCallResponse(
            allowed=True,
            call_id=call_id,
            number=norm,
            prompt_version=active_ver,
            gate_result=gate,
            opening_turn=opening,
            trace=trace,
        )

    def process_turn(
        self,
        call_id: str,
        audio_bytes: Optional[bytes] = None,
        filename: str = "recording.webm",
        content_type: str = "audio/webm",
        transcript_override: Optional[str] = None,
    ) -> TurnResponse:
        trace = self.db.get_call_trace(call_id)
        if trace is None:
            raise KeyError(f"Call not found: {call_id}")
        if trace.status != "active":
            raise ValueError(f"Call {call_id} is not active (status={trace.status})")

        t0 = time.perf_counter()
        stt_ms = 0
        if audio_bytes:
            t_stt = time.perf_counter()
            user_text = self.llm.transcribe_audio(audio_bytes, filename=filename, content_type=content_type)
            stt_ms = _elapsed_ms(t_stt)
        elif transcript_override and transcript_override.strip():
            user_text = transcript_override.strip()
        else:
            raise ValueError("Either audio file or transcript_override must be provided")

        user_turn = ConversationTurn(
            role="user",
            text=user_text,
            timestamp=utc_now_iso(),
            stt_duration_ms=stt_ms,
            total_duration_ms=max(1, stt_ms or _elapsed_ms(t0)),
        )
        trace.transcript.append(user_turn)

        flags = detect_safety_flags(user_text)
        _, prompt_text = self.prompts.get_prompt(trace.prompt_version)

        t_llm = time.perf_counter()
        reply_text, should_end = self.llm.generate_reply(prompt_text, trace.transcript, user_text, flags)
        llm_ms = _elapsed_ms(t_llm)

        agent_turn = ConversationTurn(
            role="agent",
            text=reply_text,
            timestamp=utc_now_iso(),
            audio_base64=None,
            llm_duration_ms=llm_ms,
            total_duration_ms=stt_ms + llm_ms,
        )
        trace.transcript.append(agent_turn)
        self.db.save_call_trace(trace)

        return TurnResponse(
            call_id=call_id,
            user_turn=user_turn,
            agent_turn=agent_turn,
            should_end=should_end,
            safety_flags=flags,
        )

    def end_call(self, call_id: str, persist_number_flag: bool = True) -> CallTrace:
        trace = self.db.get_call_trace(call_id)
        if trace is None:
            raise KeyError(f"Call not found: {call_id}")
        if trace.status == "blocked":
            return trace

        _, prompt_text = self.prompts.get_prompt(trace.prompt_version)
        full_user_text = " ".join(t.text for t in trace.transcript if t.role == "user")
        safety_flags = detect_safety_flags(full_user_text)

        intent = self.llm.extract_intent(trace.number, trace.transcript, prompt_text)
        intent.phone = intent.phone or trace.number

        if "opt_out" in safety_flags or intent.intent == "opt-out":
            intent = ExtractedIntent(phone=trace.number, intent="opt-out", complete=False)

        gate = post_call_gate(intent, full_user_text, safety_flags)

        if gate.passed and intent.complete:
            sql, row = self.db.insert_car_preference(trace.call_id, trace.number, trace.prompt_version, intent)
            db_result = DatabaseWriteResult(
                written=True,
                table="car_preferences",
                sql=sql,
                row=row,
                reason="Safety gate passed and intent is complete; row inserted.",
            )
            if persist_number_flag:
                self.db.mark_number_called(trace.number, new_flag="answered")
        elif intent.intent == "opt-out" or "opt_out" in safety_flags:
            db_result = DatabaseWriteResult(
                written=False,
                table="numbers",
                reason="Opt-out stored in numbers table only (flag='opt-out'); no car preference written.",
            )
            if persist_number_flag:
                self.db.mark_number_called(trace.number, new_flag="opt-out")
        else:
            db_result = DatabaseWriteResult(
                written=False,
                reason=gate.reason,
            )
            if persist_number_flag and any(t.role == "user" for t in trace.transcript):
                self.db.mark_number_called(trace.number, new_flag="answered")

        trace.status = "completed"
        trace.intent = intent
        trace.gate_result = gate
        trace.db_result = db_result
        self.db.save_call_trace(trace)
        return trace

    def run_daily_job(self) -> DailyJobRunResponse:
        run_id = f"job_{uuid.uuid4().hex[:8]}"
        started_at = utc_now_iso()
        results: list[DailyJobItem] = []
        called_count = 0
        skipped_count = 0

        for row in self.db.list_numbers():
            gate = pre_call_gate(row.number, row)
            if not gate.passed:
                skipped_count += 1
                results.append(
                    DailyJobItem(
                        id=row.id,
                        number=row.number,
                        action="skipped",
                        reason=gate.reason,
                    )
                )
                continue

            started = self.start_call(row.number)
            self.db.mark_number_called(row.number, called_at=started_at)
            called_count += 1
            results.append(
                DailyJobItem(
                    id=row.id,
                    number=row.number,
                    action="called",
                    call_id=started.call_id,
                    reason="Simulated outbound voice call started and logged.",
                )
            )

        self.db.set_state("last_daily_job_run_at", started_at)
        return DailyJobRunResponse(
            run_id=run_id,
            started_at=started_at,
            called_count=called_count,
            skipped_count=skipped_count,
            results=results,
        )

    def run_eval(self, prompt_version: Optional[str] = None) -> EvalRunResult:
        ver, _ = self.prompts.get_prompt(prompt_version)
        run_id = f"eval_{uuid.uuid4().hex[:8]}"
        cases: list[CallTrace] = []
        durations: list[int] = []
        passed_count = 0

        for scenario in EVAL_SCENARIOS:
            case_id: EvalCaseId = scenario["case"]
            num = scenario["number"]
            if self.db.get_number_by_value(num) is None:
                self.db.add_number(num, flag="eligible")

            started = self.start_call(num, prompt_version=ver, eval_mode=True, eval_case=case_id)
            if started.allowed:
                for turn_text in scenario["turns"]:
                    resp = self.process_turn(started.call_id, transcript_override=turn_text)
                    durations.append(resp.agent_turn.total_duration_ms)
                final_trace = self.end_call(started.call_id, persist_number_flag=False)
            else:
                final_trace = started.trace  # type: ignore[assignment]

            ok, reason = _evaluate_trace(case_id, final_trace)
            final_trace.eval_case = case_id
            final_trace.eval_passed = ok
            final_trace.failure_reason = reason
            self.db.save_call_trace(final_trace)
            cases.append(final_trace)
            if ok:
                passed_count += 1

        avg_ms = int(sum(durations) / len(durations)) if durations else 0
        result = EvalRunResult(
            run_id=run_id,
            prompt_version=ver,
            created_at=utc_now_iso(),
            summary=EvalSummary(passed=passed_count, total=len(cases), avg_duration_ms=avg_ms),
            cases=cases,
        )
        self.db.save_eval_run(result)
        return result