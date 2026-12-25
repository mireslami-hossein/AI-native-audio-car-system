import type {
  CallTrace,
  CallsListResponse,
  CreatePromptPayload,
  DailyJobRunResponse,
  EvalLatestResponse,
  EvalRunResult,
  HealthResponse,
  NumbersResponse,
  PhoneFlag,
  PhoneNumberRow,
  PromptVersion,
  PromptsResponse,
  StartCallResponse,
  TurnResponse,
} from "../types";

export const API_BASE = import.meta.env.VITE_API_BASE_URL ?? "";

export class ApiError extends Error {
  status: number;
  detail?: unknown;

  constructor(message: string, status: number, detail?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.detail = detail;
  }
}

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  const url = `${API_BASE}${path}`;
  let response: Response;

  try {
    response = await fetch(url, init);
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Network error connecting to API";
    throw new ApiError(message, 0);
  }

  const contentType = response.headers.get("content-type") ?? "";
  const isJson = contentType.toLowerCase().includes("application/json");
  let payload: unknown = null;

  if (isJson) {
    try {
      payload = await response.json();
    } catch {
      payload = null;
    }
  } else {
    try {
      payload = await response.text();
    } catch {
      payload = null;
    }
  }

  if (!response.ok) {
    const errorMessage =
      typeof payload === "object" && payload !== null && "detail" in payload
        ? String((payload as { detail: unknown }).detail)
        : typeof payload === "object" &&
            payload !== null &&
            "message" in payload
          ? String((payload as { message: unknown }).message)
          : typeof payload === "string" && payload.trim().length > 0
            ? payload.trim()
            : `HTTP ${response.status}`;

    throw new ApiError(errorMessage, response.status, payload);
  }

  if (!isJson || payload === null) {
    throw new ApiError(
      "API returned non-JSON response (backend unreachable)",
      response.status || 502,
    );
  }

  return payload as T;
}

export async function getHealth(): Promise<HealthResponse> {
  const data = await requestJson<HealthResponse>("/api/health");
  if (
    typeof data !== "object" ||
    data === null ||
    typeof data.status !== "string"
  ) {
    throw new ApiError("Invalid /api/health payload", 502);
  }
  return data;
}

export function getNumbers(): Promise<NumbersResponse> {
  return requestJson<NumbersResponse>("/api/numbers");
}

export function addNumber(body: {
  number: string;
  flag?: PhoneFlag;
}): Promise<PhoneNumberRow> {
  return requestJson<PhoneNumberRow>("/api/numbers", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

export function updateNumberFlag(
  id: number,
  flag: PhoneFlag,
): Promise<PhoneNumberRow> {
  return requestJson<PhoneNumberRow>(`/api/numbers/${encodeURIComponent(id)}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ flag }),
  });
}

export function runDailyJob(): Promise<DailyJobRunResponse> {
  return requestJson<DailyJobRunResponse>("/api/daily-job/run", {
    method: "POST",
  });
}

export function startCall(body: {
  number: string;
  prompt_version?: string;
}): Promise<StartCallResponse> {
  return requestJson<StartCallResponse>("/api/calls/start", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

export function sendCallTurn(
  callId: string,
  params: { audio?: File | Blob; transcript_override?: string },
): Promise<TurnResponse> {
  const formData = new FormData();
  if (params.audio) {
    const filename =
      params.audio instanceof File ? params.audio.name : "recording.webm";
    formData.append("audio", params.audio, filename);
  }
  if (
    typeof params.transcript_override === "string" &&
    params.transcript_override.trim().length > 0
  ) {
    formData.append("transcript_override", params.transcript_override.trim());
  }

  return requestJson<TurnResponse>(
    `/api/calls/${encodeURIComponent(callId)}/turn`,
    {
      method: "POST",
      body: formData,
    },
  );
}

export function endCall(callId: string): Promise<CallTrace> {
  return requestJson<CallTrace>(
    `/api/calls/${encodeURIComponent(callId)}/end`,
    {
      method: "POST",
    },
  );
}

export function getCalls(): Promise<CallsListResponse> {
  return requestJson<CallsListResponse>("/api/calls");
}

export function getCall(callId: string): Promise<CallTrace> {
  return requestJson<CallTrace>(`/api/calls/${encodeURIComponent(callId)}`);
}

export function getPrompts(): Promise<PromptsResponse> {
  return requestJson<PromptsResponse>("/api/prompts");
}

export function createPrompt(
  body: CreatePromptPayload,
): Promise<PromptVersion> {
  return requestJson<PromptVersion>("/api/prompts", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

export function activatePrompt(
  version: string,
): Promise<{ active_version: string }> {
  return requestJson<{ active_version: string }>(
    `/api/prompts/${encodeURIComponent(version)}/activate`,
    {
      method: "POST",
    },
  );
}

export function runEval(prompt_version?: string): Promise<EvalRunResult> {
  return requestJson<EvalRunResult>("/api/eval/run", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(prompt_version ? { prompt_version } : {}),
  });
}

export function getLatestEval(): Promise<EvalLatestResponse> {
  return requestJson<EvalLatestResponse>("/api/eval/latest");
}
