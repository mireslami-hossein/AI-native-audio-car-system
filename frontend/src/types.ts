export type Language = "fa" | "en";
export type ThemeMode = "light" | "dark";
export type AppTab = "studio" | "numbers" | "prompts";

export type PhoneFlag = "eligible" | "answered" | "opt-out";
export type IntentType = "prefer" | "none" | "opt-out" | "unclear";
export type EvalCaseId = "clear" | "noisy" | "ambiguous" | "out_of_scope";

export interface HealthResponse {
  status: string;
  llm_provider: string;
  model: string;
  active_prompt_version: string;
  db_path: string;
  scheduler_running: boolean;
}

export interface PhoneNumberRow {
  id: number;
  number: string;
  flag: PhoneFlag;
  last_called_at: string | null;
}

export interface SchedulerStatus {
  running: boolean;
  daily_hour: number | string;
  last_run_at: string | null;
  next_run_at: string | null;
}

export interface NumbersResponse {
  numbers: PhoneNumberRow[];
  scheduler: SchedulerStatus;
}

export interface DailyJobItem {
  id?: number;
  number: string;
  action?: string;
  status?: string;
  outcome?: string;
  reason?: string;
  call_id?: string | null;
}

export interface DailyJobRunResponse {
  run_id: string;
  started_at: string;
  called_count: number;
  skipped_count: number;
  results: DailyJobItem[];
}

export interface ExtractedIntent {
  phone: string;
  intent: IntentType;
  make: string;
  body_type_or_model: string;
  budget: string;
  complete: boolean;
}

export interface ConversationTurn {
  role: "user" | "agent";
  text: string;
  timestamp?: string;
  audio_base64?: string | null;
  stt_duration_ms?: number;
  llm_duration_ms?: number;
  total_duration_ms: number;
}

export interface SafetyGateCheck {
  rule: string;
  passed: boolean;
  detail?: string;
}

export interface SafetyGateResult {
  passed: boolean;
  reason: string;
  checks: SafetyGateCheck[];
}

export interface DatabaseWriteResult {
  written: boolean;
  table?: string;
  sql?: string;
  row?: Record<string, unknown> | null;
  reason: string;
}

export interface CallTrace {
  call_id: string;
  number: string;
  prompt_version: string;
  status: "active" | "completed" | "blocked";
  transcript: ConversationTurn[];
  intent: ExtractedIntent | null;
  gate_result: SafetyGateResult;
  db_result: DatabaseWriteResult;
  eval_case?: EvalCaseId | null;
  eval_passed?: boolean | null;
  failure_reason?: string | null;
  created_at: string;
}

export interface StartCallResponse {
  allowed: boolean;
  call_id: string;
  number: string;
  prompt_version: string;
  gate_result: SafetyGateResult;
  opening_turn?: ConversationTurn;
  trace?: CallTrace;
}

export interface TurnResponse {
  call_id: string;
  user_turn: ConversationTurn;
  agent_turn: ConversationTurn;
  should_end: boolean;
  safety_flags: string[];
}

export interface CallsListResponse {
  calls: CallTrace[];
}

export interface PromptVersion {
  version: string;
  content: string;
  notes: string;
  fixed_cases: EvalCaseId[];
  broke_cases: EvalCaseId[];
  created_at: string;
}

export interface PromptsResponse {
  active_version: string;
  versions: PromptVersion[];
}

export interface CreatePromptPayload {
  version: string;
  content: string;
  notes: string;
  fixed_cases: EvalCaseId[];
  broke_cases: EvalCaseId[];
  set_active?: boolean;
}

export interface EvalRunResult {
  run_id: string;
  prompt_version: string;
  created_at: string;
  summary: {
    passed: number;
    total: number;
    avg_duration_ms: number;
  };
  cases: CallTrace[];
}

export interface EvalVersionSummary {
  prompt_version: string;
  passed: number;
  total: number;
  avg_duration_ms: number;
  case_results: Record<EvalCaseId, boolean>;
}

export interface EvalLatestResponse {
  latest: EvalRunResult | null;
  history: EvalVersionSummary[];
}

export type StepStatus = "idle" | "active" | "passed" | "blocked";

export interface PipelineStepState {
  id: "eligible" | "stt" | "tts" | "extract" | "safety" | "db";
  status: StepStatus;
}
