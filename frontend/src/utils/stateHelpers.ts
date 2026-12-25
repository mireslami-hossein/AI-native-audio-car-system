import type {
  CallTrace,
  PhoneNumberRow,
  PipelineStepState,
} from "../types";

export const CALL_HISTORY_STORAGE_KEY = "car_voice_agent_calls_v1";

export type CallSidebarBadgeKind =
  | "written"
  | "opt-out"
  | "blocked"
  | "unclear"
  | "active"
  | "completed";

export function deriveSidebarStatus(trace: CallTrace): CallSidebarBadgeKind {
  if (trace.status === "blocked" || !trace.gate_result.passed) {
    return "blocked";
  }
  if (trace.intent?.intent === "opt-out") {
    return "opt-out";
  }
  if (trace.db_result.written) {
    return "written";
  }
  if (trace.status === "active") {
    return "active";
  }
  if (trace.intent?.intent === "unclear") {
    return "unclear";
  }
  return "completed";
}

export function mergeCallHistories(
  apiCalls: CallTrace[],
  localCalls: CallTrace[],
): CallTrace[] {
  const map = new Map<string, CallTrace>();

  for (const call of localCalls) {
    if (call && call.call_id) {
      map.set(call.call_id, call);
    }
  }

  // API records override local cache for the same call_id
  for (const call of apiCalls) {
    if (call && call.call_id) {
      map.set(call.call_id, call);
    }
  }

  return Array.from(map.values()).sort((a, b) => {
    const timeA = Date.parse(a.created_at) || 0;
    const timeB = Date.parse(b.created_at) || 0;
    return timeB - timeA;
  });
}

export function computeNumberStats(numbers: PhoneNumberRow[]): {
  total: number;
  eligible: number;
  answered: number;
  optOut: number;
} {
  let eligible = 0;
  let answered = 0;
  let optOut = 0;

  for (const row of numbers) {
    if (row.flag === "eligible") eligible += 1;
    else if (row.flag === "answered") answered += 1;
    else if (row.flag === "opt-out") optOut += 1;
  }

  return {
    total: numbers.length,
    eligible,
    answered,
    optOut,
  };
}

export interface PipelineActivity {
  starting?: boolean;
  sendingTurn?: boolean;
  ending?: boolean;
}

export function derivePipelineSteps(
  trace: CallTrace | null,
  activity: PipelineActivity = {},
): PipelineStepState[] {
  if (activity.starting) {
    return [
      { id: "eligible", status: "active" },
      { id: "stt", status: "idle" },
      { id: "tts", status: "idle" },
      { id: "extract", status: "idle" },
      { id: "safety", status: "idle" },
      { id: "db", status: "idle" },
    ];
  }

  if (!trace) {
    return [
      { id: "eligible", status: "idle" },
      { id: "stt", status: "idle" },
      { id: "tts", status: "idle" },
      { id: "extract", status: "idle" },
      { id: "safety", status: "idle" },
      { id: "db", status: "idle" },
    ];
  }

  const hasUserTurn = trace.transcript.some((t) => t.role === "user");
  const hasAgentTurn = trace.transcript.some((t) => t.role === "agent");
  const isBlockedOnStart = trace.status === "blocked" && !hasUserTurn;

  if (isBlockedOnStart) {
    return [
      { id: "eligible", status: "blocked" },
      { id: "stt", status: "idle" },
      { id: "tts", status: "idle" },
      { id: "extract", status: "idle" },
      { id: "safety", status: "blocked" },
      { id: "db", status: "idle" },
    ];
  }

  if (activity.sendingTurn) {
    return [
      { id: "eligible", status: "passed" },
      { id: "stt", status: "active" },
      { id: "tts", status: "active" },
      { id: "extract", status: "idle" },
      { id: "safety", status: "idle" },
      { id: "db", status: "idle" },
    ];
  }

  if (activity.ending) {
    return [
      { id: "eligible", status: "passed" },
      { id: "stt", status: hasUserTurn ? "passed" : "idle" },
      { id: "tts", status: hasAgentTurn ? "passed" : "idle" },
      { id: "extract", status: "active" },
      { id: "safety", status: "idle" },
      { id: "db", status: "idle" },
    ];
  }

  if (trace.status === "active") {
    return [
      { id: "eligible", status: "passed" },
      { id: "stt", status: hasUserTurn ? "passed" : "idle" },
      { id: "tts", status: hasAgentTurn ? "passed" : "idle" },
      { id: "extract", status: "idle" },
      { id: "safety", status: "idle" },
      { id: "db", status: "idle" },
    ];
  }

  // Completed or blocked after turns
  const gatePassed = trace.gate_result.passed;
  const dbStatus: PipelineStepState["status"] = trace.db_result.written
    ? "passed"
    : !gatePassed
      ? "blocked"
      : "idle";

  return [
    { id: "eligible", status: "passed" },
    { id: "stt", status: hasUserTurn ? "passed" : "idle" },
    { id: "tts", status: hasAgentTurn ? "passed" : "idle" },
    { id: "extract", status: trace.intent ? "passed" : "idle" },
    { id: "safety", status: gatePassed ? "passed" : "blocked" },
    { id: "db", status: dbStatus },
  ];
}

export function formatShortTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  const hours = String(date.getHours()).padStart(2, "0");
  const mins = String(date.getMinutes()).padStart(2, "0");
  return `${hours}:${mins}`;
}

export function formatTimestampLtr(iso: string | null | undefined): string {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  const hh = String(date.getHours()).padStart(2, "0");
  const mm = String(date.getMinutes()).padStart(2, "0");
  return `${y}-${m}-${d} ${hh}:${mm}`;
}

export function formatDurationMs(ms: number | undefined | null): string {
  if (typeof ms !== "number" || Number.isNaN(ms)) return "—";
  return `${Math.round(ms)} ms`;
}

export function loadLocalCalls(): CallTrace[] {
  try {
    const raw = window.localStorage.getItem(CALL_HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as CallTrace[]) : [];
  } catch {
    return [];
  }
}

export function saveLocalCalls(calls: CallTrace[]): void {
  try {
    window.localStorage.setItem(
      CALL_HISTORY_STORAGE_KEY,
      JSON.stringify(calls.slice(0, 100)),
    );
  } catch {
    // Ignore storage quota errors silently
  }
}
