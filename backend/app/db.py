from __future__ import annotations

import json
import sqlite3
import threading
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Optional

from .schemas import CallTrace, EvalRunResult, EvalVersionSummary, ExtractedIntent, PhoneFlag, PhoneNumberRow

_DB_LOCK = threading.RLock()

SEED_NUMBERS: list[tuple[str, PhoneFlag]] = [
    ("+989121112233", "eligible"),
    ("+989122223344", "eligible"),
    ("+989123334455", "eligible"),
    ("+989124445566", "answered"),
    ("+989125556677", "opt-out"),
]


def utc_now_iso() -> str:
    return datetime.now(timezone.utc).replace(microsecond=0).isoformat().replace("+00:00", "Z")


def normalize_phone(raw: str) -> str:
    cleaned = "".join(ch for ch in (raw or "").strip() if ch.isdigit() or ch == "+")
    return cleaned


class Database:
    def __init__(self, db_path: Path) -> None:
        self.db_path = db_path
        self.db_path.parent.mkdir(parents=True, exist_ok=True)
        self._init_schema()

    def _connect(self) -> sqlite3.Connection:
        conn = sqlite3.connect(str(self.db_path), check_same_thread=False)
        conn.row_factory = sqlite3.Row
        return conn

    def _init_schema(self) -> None:
        with _DB_LOCK, self._connect() as conn:
            conn.executescript(
                """
                CREATE TABLE IF NOT EXISTS numbers (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    number TEXT NOT NULL UNIQUE,
                    flag TEXT NOT NULL DEFAULT 'eligible'
                        CHECK (flag IN ('eligible', 'answered', 'opt-out')),
                    last_called_at TEXT
                );

                CREATE TABLE IF NOT EXISTS calls (
                    call_id TEXT PRIMARY KEY,
                    number TEXT NOT NULL,
                    prompt_version TEXT NOT NULL,
                    status TEXT NOT NULL,
                    transcript_json TEXT NOT NULL,
                    intent_json TEXT,
                    gate_json TEXT NOT NULL,
                    db_result_json TEXT NOT NULL,
                    eval_case TEXT,
                    eval_passed INTEGER,
                    failure_reason TEXT,
                    created_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS car_preferences (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    call_id TEXT NOT NULL UNIQUE,
                    number TEXT NOT NULL,
                    prompt_version TEXT NOT NULL,
                    phone TEXT NOT NULL,
                    intent TEXT NOT NULL,
                    make TEXT NOT NULL DEFAULT '',
                    body_type_or_model TEXT NOT NULL DEFAULT '',
                    budget TEXT NOT NULL DEFAULT '',
                    complete INTEGER NOT NULL DEFAULT 0,
                    created_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS eval_runs (
                    run_id TEXT PRIMARY KEY,
                    prompt_version TEXT NOT NULL,
                    created_at TEXT NOT NULL,
                    summary_json TEXT NOT NULL,
                    cases_json TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS scheduler_state (
                    key TEXT PRIMARY KEY,
                    value TEXT
                );
                """
            )
            count = conn.execute("SELECT COUNT(*) FROM numbers").fetchone()[0]
            if count == 0:
                now = utc_now_iso()
                for num, flag in SEED_NUMBERS:
                    last_called = now if flag == "answered" else None
                    conn.execute(
                        "INSERT OR IGNORE INTO numbers (number, flag, last_called_at) VALUES (?, ?, ?)",
                        (num, flag, last_called),
                    )
            conn.commit()

    def list_numbers(self) -> list[PhoneNumberRow]:
        with _DB_LOCK, self._connect() as conn:
            rows = conn.execute(
                "SELECT id, number, flag, last_called_at FROM numbers ORDER BY id ASC"
            ).fetchall()
            return [PhoneNumberRow(**dict(r)) for r in rows]

    def get_number_by_value(self, number: str) -> Optional[PhoneNumberRow]:
        norm = normalize_phone(number)
        if not norm:
            return None
        with _DB_LOCK, self._connect() as conn:
            row = conn.execute(
                "SELECT id, number, flag, last_called_at FROM numbers WHERE number = ?",
                (norm,),
            ).fetchone()
            return PhoneNumberRow(**dict(row)) if row else None

    def add_number(self, number: str, flag: PhoneFlag = "eligible") -> PhoneNumberRow:
        norm = normalize_phone(number)
        if not norm:
            raise ValueError("Phone number is empty or invalid")
        with _DB_LOCK, self._connect() as conn:
            conn.execute(
                "INSERT INTO numbers (number, flag, last_called_at) VALUES (?, ?, NULL)",
                (norm, flag),
            )
            conn.commit()
            row = conn.execute(
                "SELECT id, number, flag, last_called_at FROM numbers WHERE number = ?",
                (norm,),
            ).fetchone()
            return PhoneNumberRow(**dict(row))

    def update_number_flag(self, row_id: int, flag: PhoneFlag) -> Optional[PhoneNumberRow]:
        with _DB_LOCK, self._connect() as conn:
            cur = conn.execute("UPDATE numbers SET flag = ? WHERE id = ?", (flag, row_id))
            if cur.rowcount == 0:
                return None
            conn.commit()
            row = conn.execute(
                "SELECT id, number, flag, last_called_at FROM numbers WHERE id = ?",
                (row_id,),
            ).fetchone()
            return PhoneNumberRow(**dict(row)) if row else None

    def mark_number_called(self, number: str, new_flag: Optional[PhoneFlag] = None, called_at: Optional[str] = None) -> None:
        norm = normalize_phone(number)
        ts = called_at or utc_now_iso()
        with _DB_LOCK, self._connect() as conn:
            if new_flag:
                conn.execute(
                    "UPDATE numbers SET flag = ?, last_called_at = ? WHERE number = ?",
                    (new_flag, ts, norm),
                )
            else:
                conn.execute(
                    "UPDATE numbers SET last_called_at = ? WHERE number = ?",
                    (ts, norm),
                )
            conn.commit()

    def save_call_trace(self, trace: CallTrace) -> None:
        with _DB_LOCK, self._connect() as conn:
            conn.execute(
                """
                INSERT INTO calls (
                    call_id, number, prompt_version, status,
                    transcript_json, intent_json, gate_json, db_result_json,
                    eval_case, eval_passed, failure_reason, created_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT(call_id) DO UPDATE SET
                    status = excluded.status,
                    transcript_json = excluded.transcript_json,
                    intent_json = excluded.intent_json,
                    gate_json = excluded.gate_json,
                    db_result_json = excluded.db_result_json,
                    eval_case = excluded.eval_case,
                    eval_passed = excluded.eval_passed,
                    failure_reason = excluded.failure_reason
                """,
                (
                    trace.call_id,
                    trace.number,
                    trace.prompt_version,
                    trace.status,
                    json.dumps([t.model_dump() for t in trace.transcript], ensure_ascii=False),
                    json.dumps(trace.intent.model_dump(), ensure_ascii=False) if trace.intent else None,
                    json.dumps(trace.gate_result.model_dump(), ensure_ascii=False),
                    json.dumps(trace.db_result.model_dump(), ensure_ascii=False),
                    trace.eval_case,
                    None if trace.eval_passed is None else int(trace.eval_passed),
                    trace.failure_reason,
                    trace.created_at,
                ),
            )
            conn.commit()

    def _row_to_trace(self, row: sqlite3.Row) -> CallTrace:
        return CallTrace(
            call_id=row["call_id"],
            number=row["number"],
            prompt_version=row["prompt_version"],
            status=row["status"],
            transcript=json.loads(row["transcript_json"]),
            intent=json.loads(row["intent_json"]) if row["intent_json"] else None,
            gate_result=json.loads(row["gate_json"]),
            db_result=json.loads(row["db_result_json"]),
            eval_case=row["eval_case"],
            eval_passed=None if row["eval_passed"] is None else bool(row["eval_passed"]),
            failure_reason=row["failure_reason"],
            created_at=row["created_at"],
        )

    def get_call_trace(self, call_id: str) -> Optional[CallTrace]:
        with _DB_LOCK, self._connect() as conn:
            row = conn.execute("SELECT * FROM calls WHERE call_id = ?", (call_id,)).fetchone()
            return self._row_to_trace(row) if row else None

    def list_call_traces(self, limit: int = 100) -> list[CallTrace]:
        with _DB_LOCK, self._connect() as conn:
            rows = conn.execute(
                "SELECT * FROM calls ORDER BY created_at DESC LIMIT ?", (limit,)
            ).fetchall()
            return [self._row_to_trace(r) for r in rows]

    def insert_car_preference(
        self, call_id: str, number: str, prompt_version: str, intent: ExtractedIntent
    ) -> tuple[str, dict[str, Any]]:
        created_at = utc_now_iso()
        sql = (
            "INSERT INTO car_preferences "
            "(call_id, number, prompt_version, phone, intent, make, body_type_or_model, budget, complete, created_at) "
            "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
        )
        params = (
            call_id,
            number,
            prompt_version,
            intent.phone or number,
            intent.intent,
            intent.make or "",
            intent.body_type_or_model or "",
            intent.budget or "",
            1 if intent.complete else 0,
            created_at,
        )
        with _DB_LOCK, self._connect() as conn:
            conn.execute(sql, params)
            conn.commit()
            row = conn.execute("SELECT * FROM car_preferences WHERE call_id = ?", (call_id,)).fetchone()
            row_dict = dict(row)
        display_sql = (
            "INSERT INTO car_preferences "
            "(call_id, number, prompt_version, phone, intent, make, body_type_or_model, budget, complete, created_at) "
            f"VALUES ('{call_id}', '{number}', '{prompt_version}', '{intent.phone or number}', "
            f"'{intent.intent}', '{intent.make}', '{intent.body_type_or_model}', '{intent.budget}', "
            f"{1 if intent.complete else 0}, '{created_at}');"
        )
        return display_sql, row_dict

    def list_car_preferences(self) -> list[dict[str, Any]]:
        with _DB_LOCK, self._connect() as conn:
            rows = conn.execute("SELECT * FROM car_preferences ORDER BY id DESC").fetchall()
            return [dict(r) for r in rows]

    def save_eval_run(self, result: EvalRunResult) -> None:
        with _DB_LOCK, self._connect() as conn:
            conn.execute(
                """
                INSERT INTO eval_runs (run_id, prompt_version, created_at, summary_json, cases_json)
                VALUES (?, ?, ?, ?, ?)
                """,
                (
                    result.run_id,
                    result.prompt_version,
                    result.created_at,
                    json.dumps(result.summary.model_dump(), ensure_ascii=False),
                    json.dumps([c.model_dump() for c in result.cases], ensure_ascii=False),
                ),
            )
            conn.commit()

    def get_latest_eval_and_history(self) -> tuple[Optional[EvalRunResult], list[EvalVersionSummary]]:
        with _DB_LOCK, self._connect() as conn:
            rows = conn.execute("SELECT * FROM eval_runs ORDER BY created_at DESC").fetchall()
        if not rows:
            return None, []
        latest_row = rows[0]
        latest = EvalRunResult(
            run_id=latest_row["run_id"],
            prompt_version=latest_row["prompt_version"],
            created_at=latest_row["created_at"],
            summary=json.loads(latest_row["summary_json"]),
            cases=json.loads(latest_row["cases_json"]),
        )
        history_by_version: dict[str, EvalVersionSummary] = {}
        for r in rows:
            ver = r["prompt_version"]
            if ver in history_by_version:
                continue
            summary = json.loads(r["summary_json"])
            cases = json.loads(r["cases_json"])
            case_results: dict[str, bool] = {}
            for c in cases:
                if c.get("eval_case"):
                    case_results[c["eval_case"]] = bool(c.get("eval_passed"))
            history_by_version[ver] = EvalVersionSummary(
                prompt_version=ver,
                passed=summary["passed"],
                total=summary["total"],
                avg_duration_ms=summary["avg_duration_ms"],
                case_results=case_results,
            )
        return latest, list(reversed(list(history_by_version.values())))

    def set_state(self, key: str, value: str) -> None:
        with _DB_LOCK, self._connect() as conn:
            conn.execute(
                "INSERT INTO scheduler_state (key, value) VALUES (?, ?) "
                "ON CONFLICT(key) DO UPDATE SET value = excluded.value",
                (key, value),
            )
            conn.commit()

    def get_state(self, key: str) -> Optional[str]:
        with _DB_LOCK, self._connect() as conn:
            row = conn.execute("SELECT value FROM scheduler_state WHERE key = ?", (key,)).fetchone()
            return row["value"] if row else None