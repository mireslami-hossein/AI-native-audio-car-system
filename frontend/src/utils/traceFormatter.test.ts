import assert from "node:assert/strict";
import test from "node:test";
import type { CallTrace, EvalRunResult } from "../types";
import { formatEvalSuiteTraces, formatOfficialTrace } from "./traceFormatter";

const writtenTrace: CallTrace = {
  call_id: "call_001",
  number: "09121112233",
  prompt_version: "v1.1",
  status: "completed",
  created_at: "2026-12-25T10:00:00Z",
  eval_case: "clear",
  eval_passed: true,
  transcript: [
    {
      role: "agent",
      text: "سلام، چه نوع خودرویی مد نظرتان است؟",
      total_duration_ms: 420,
      llm_duration_ms: 300,
    },
    {
      role: "user",
      text: "تویوتا کمری می‌خواهم با بودجه سه میلیارد",
      total_duration_ms: 910,
      stt_duration_ms: 610,
    },
  ],
  intent: {
    phone: "09121112233",
    intent: "prefer",
    make: "Toyota",
    body_type_or_model: "Camry",
    budget: "3B",
    complete: true,
  },
  gate_result: {
    passed: true,
    reason: "All safety checks passed",
    checks: [
      { rule: "eligible_number", passed: true, detail: "found in numbers table" },
      { rule: "no_guessed_make", passed: true },
    ],
  },
  db_result: {
    written: true,
    table: "car_preferences",
    sql: "INSERT INTO car_preferences (phone, make) VALUES (?, ?)",
    row: { id: 1, phone: "09121112233", make: "Toyota" },
    reason: "Preference saved",
  },
};

test("formatOfficialTrace renders full written SQLite trace accurately", () => {
  const md = formatOfficialTrace(writtenTrace);
  assert.match(md, /## Official Call Trace \(clear\)/);
  assert.match(md, /\*\*Result:\*\* \*\*PASS\*\*/);
  assert.match(md, /1\. \*\*Agent\*\* \[420ms \(llm=300ms\)\]: سلام/);
  assert.match(md, /2\. \*\*User\*\* \[910ms \(stt=610ms\)\]: تویوتا کمری/);
  assert.match(md, /- `make`: Toyota/);
  assert.match(md, /- `complete`: yes/);
  assert.match(md, /```sql/);
  assert.match(md, /INSERT INTO car_preferences/);
  assert.match(md, /"make": "Toyota"/);
});

test("formatOfficialTrace renders (empty) for unset intent fields and refusal reason when not written", () => {
  const blockedTrace: CallTrace = {
    call_id: "call_002",
    number: "09129998877",
    prompt_version: "v1.0",
    status: "blocked",
    created_at: "2026-12-25T10:05:00Z",
    eval_case: "out_of_scope",
    eval_passed: true,
    transcript: [],
    intent: {
      phone: "09129998877",
      intent: "opt-out",
      make: "",
      body_type_or_model: "",
      budget: "",
      complete: false,
    },
    gate_result: {
      passed: false,
      reason: "Number is opted-out",
      checks: [{ rule: "not_opted_out", passed: false, detail: "flag=opt-out" }],
    },
    db_result: {
      written: false,
      reason: "Opt-out stored in numbers table only; no preference written",
    },
  };

  const md = formatOfficialTrace(blockedTrace);
  assert.match(md, /- `make`: \(empty\)/);
  assert.match(md, /- `body_type_or_model`: \(empty\)/);
  assert.match(md, /- `budget`: \(empty\)/);
  assert.match(md, /- `complete`: no/);
  assert.match(md, /- \*\*Decision:\*\* BLOCKED/);
  assert.match(md, /- \*\*Written:\*\* no/);
  assert.match(md, /Opt-out stored in numbers table only/);
});

test("formatEvalSuiteTraces combines multiple traces with summary header", () => {
  const suite: EvalRunResult = {
    run_id: "eval_123",
    prompt_version: "v1.1",
    created_at: "2026-12-25T11:00:00Z",
    summary: { passed: 3, total: 4, avg_duration_ms: 812.4 },
    cases: [writtenTrace],
  };

  const md = formatEvalSuiteTraces(suite);
  assert.match(md, /Official Evaluation Traces — Prompt `v1\.1`/);
  assert.match(md, /\*\*Summary:\*\* 3\/4 passed/);
  assert.match(md, /\*\*Average Duration:\*\* `812 ms`/);
  assert.match(md, /## Official Call Trace \(clear\)/);
});
