import assert from "node:assert/strict";
import test from "node:test";
import type { CallTrace, PhoneNumberRow } from "../types";
import {
  computeNumberStats,
  derivePipelineSteps,
  deriveSidebarStatus,
  formatDurationMs,
  mergeCallHistories,
} from "./stateHelpers";

function makeCall(overrides: Partial<CallTrace>): CallTrace {
  return {
    call_id: "c1",
    number: "09120001111",
    prompt_version: "v1.0",
    status: "active",
    transcript: [],
    intent: null,
    gate_result: { passed: true, reason: "ok", checks: [] },
    db_result: { written: false, reason: "pending" },
    created_at: "2026-12-25T10:00:00Z",
    ...overrides,
  };
}

test("computeNumberStats counts flags strictly without mutating", () => {
  const rows: PhoneNumberRow[] = [
    { id: 1, number: "09121", flag: "eligible", last_called_at: null },
    { id: 2, number: "09122", flag: "eligible", last_called_at: null },
    { id: 3, number: "09123", flag: "answered", last_called_at: "2026-12-25T09:00:00Z" },
    { id: 4, number: "09124", flag: "opt-out", last_called_at: null },
  ];
  assert.deepEqual(computeNumberStats(rows), {
    total: 4,
    eligible: 2,
    answered: 1,
    optOut: 1,
  });
});

test("mergeCallHistories prefers API copy and sorts newest first", () => {
  const localOlder = makeCall({
    call_id: "old",
    created_at: "2026-12-25T08:00:00Z",
    status: "active",
  });
  const localSame = makeCall({
    call_id: "same",
    created_at: "2026-12-25T09:00:00Z",
    status: "active",
  });
  const apiSame = makeCall({
    call_id: "same",
    created_at: "2026-12-25T09:00:00Z",
    status: "completed",
    db_result: { written: true, reason: "saved" },
  });
  const apiNew = makeCall({
    call_id: "new",
    created_at: "2026-12-25T11:00:00Z",
    status: "completed",
  });

  const merged = mergeCallHistories([apiSame, apiNew], [localOlder, localSame]);
  assert.deepEqual(
    merged.map((c) => c.call_id),
    ["new", "same", "old"],
  );
  assert.equal(merged[1].status, "completed");
  assert.equal(merged[1].db_result.written, true);
});

test("deriveSidebarStatus classifies written, opt-out, blocked, unclear", () => {
  assert.equal(
    deriveSidebarStatus(makeCall({ db_result: { written: true, reason: "ok" } })),
    "written",
  );
  assert.equal(
    deriveSidebarStatus(
      makeCall({
        status: "completed",
        intent: {
          phone: "0912",
          intent: "opt-out",
          make: "",
          body_type_or_model: "",
          budget: "",
          complete: true,
        },
      }),
    ),
    "opt-out",
  );
  assert.equal(
    deriveSidebarStatus(
      makeCall({ status: "blocked", gate_result: { passed: false, reason: "no", checks: [] } }),
    ),
    "blocked",
  );
  assert.equal(
    deriveSidebarStatus(
      makeCall({
        status: "completed",
        intent: {
          phone: "0912",
          intent: "unclear",
          make: "",
          body_type_or_model: "",
          budget: "",
          complete: false,
        },
      }),
    ),
    "unclear",
  );
});

test("derivePipelineSteps marks eligible and safety blocked when refused on start", () => {
  const blockedStart = makeCall({
    status: "blocked",
    gate_result: { passed: false, reason: "Not on list", checks: [] },
  });
  const steps = derivePipelineSteps(blockedStart);
  assert.equal(steps[0].status, "blocked");
  assert.equal(steps[4].status, "blocked");
  assert.equal(steps[5].status, "idle");
});

test("derivePipelineSteps marks all passed for completed written call", () => {
  const done = makeCall({
    status: "completed",
    transcript: [
      { role: "agent", text: "Hi", total_duration_ms: 200 },
      { role: "user", text: "Toyota", total_duration_ms: 500 },
    ],
    intent: {
      phone: "0912",
      intent: "prefer",
      make: "Toyota",
      body_type_or_model: "",
      budget: "",
      complete: true,
    },
    gate_result: { passed: true, reason: "ok", checks: [] },
    db_result: { written: true, reason: "saved" },
  });
  const steps = derivePipelineSteps(done);
  assert.deepEqual(
    steps.map((s) => s.status),
    ["passed", "passed", "passed", "passed", "passed", "passed"],
  );
});

test("formatDurationMs handles numbers and invalid values", () => {
  assert.equal(formatDurationMs(842.6), "843 ms");
  assert.equal(formatDurationMs(null), "—");
  assert.equal(formatDurationMs(undefined), "—");
});
