import { blobToWavFile } from "../utils/audioToWav";
import { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  Bot,
  ChevronDown,
  ChevronUp,
  FileSearch,
  Loader2,
  Mic,
  Paperclip,
  PhoneCall,
  PhoneOff,
  Play,
  RotateCcw,
  Send,
  Square,
  User,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import type { Translations } from "../i18n";
import type {
  CallTrace,
  ConversationTurn,
  Language,
  PhoneNumberRow,
  PipelineStepState,
  PromptVersion,
} from "../types";
import { formatDurationMs } from "../utils/stateHelpers";
import { PipelineStepper } from "./PipelineStepper";

interface VoiceStudioProps {
  t: Translations;
  lang: Language;
  healthStatus: "checking" | "connected" | "disconnected";
  numbers: PhoneNumberRow[];
  prompts: PromptVersion[];
  activePromptVersion: string;
  currentTrace: CallTrace | null;
  pipelineSteps: PipelineStepState[];
  startingCall: boolean;
  sendingTurn: boolean;
  endingCall: boolean;
  lastSafetyFlags: string[];
  shouldEndSignal: boolean;
  studioError: string | null;
  onClearError: () => void;
  onStartCall: (number: string, promptVersion?: string) => Promise<void>;
  onSendTurn: (params: {
    audio?: File | Blob;
    transcript_override?: string;
  }) => Promise<void>;
  onEndCall: () => Promise<void>;
  onOpenInspectorMobile: () => void;
  onRetryHealth: () => void;
}

function formatRecordingTimer(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function buildAudioSrc(base64: string): string {
  if (base64.startsWith("data:")) return base64;
  return `data:audio/mpeg;base64,${base64}`;
}

export function VoiceStudio({
  t,
  lang,
  healthStatus,
  numbers,
  prompts,
  activePromptVersion,
  currentTrace,
  pipelineSteps,
  startingCall,
  sendingTurn,
  endingCall,
  lastSafetyFlags,
  shouldEndSignal,
  studioError,
  onClearError,
  onStartCall,
  onSendTurn,
  onEndCall,
  onOpenInspectorMobile,
  onRetryHealth,
}: VoiceStudioProps) {
  const eligibleNumbers = numbers.filter((n) => n.flag === "eligible");

  const [useCustomNumber, setUseCustomNumber] = useState(false);
  const [selectedNumber, setSelectedNumber] = useState("");
  const [customNumber, setCustomNumber] = useState("");
  const [selectedPromptVersion, setSelectedPromptVersion] = useState(
    activePromptVersion || "",
  );
  const [launcherValidationError, setLauncherValidationError] = useState<
    string | null
  >(null);

  // Audio playback & browser TTS fallback
  const [ttsFallbackEnabled, setTtsFallbackEnabled] = useState(true);
  const [playingTurnIdx, setPlayingTurnIdx] = useState<number | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const lastAutoPlayedKeyRef = useRef<string>("");

  // MediaRecorder state
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [micError, setMicError] = useState<string | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);

  // Upload audio / transcript_override fallback drawer
  const [fallbackOpen, setFallbackOpen] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [transcriptOverride, setTranscriptOverride] = useState("");
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const transcriptEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!selectedPromptVersion && activePromptVersion) {
      setSelectedPromptVersion(activePromptVersion);
    }
  }, [activePromptVersion, selectedPromptVersion]);

  useEffect(() => {
    if (!selectedNumber && eligibleNumbers.length > 0) {
      setSelectedNumber(eligibleNumbers[0].number);
    }
  }, [eligibleNumbers, selectedNumber]);

  useEffect(() => {
    transcriptEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [currentTrace?.transcript.length, sendingTurn]);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
      if (mediaStreamRef.current) {
        mediaStreamRef.current.getTracks().forEach((tr) => tr.stop());
      }
      audioRef.current?.pause();
      if ("speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  function stopAllAudio() {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      audioRef.current = null;
    }
    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setPlayingTurnIdx(null);
  }

  function playAgentTurn(turn: ConversationTurn, index: number) {
    stopAllAudio();

    if (turn.audio_base64) {
      try {
        const audio = new Audio(buildAudioSrc(turn.audio_base64));
        audioRef.current = audio;
        setPlayingTurnIdx(index);
        audio.onended = () => setPlayingTurnIdx(null);
        audio.onerror = () => {
          setPlayingTurnIdx(null);
          if (ttsFallbackEnabled && "speechSynthesis" in window) {
            speakWithBrowser(turn.text, index);
          }
        };
        void audio.play().catch(() => {
          setPlayingTurnIdx(null);
        });
        return;
      } catch {
        setPlayingTurnIdx(null);
      }
    }

    if (ttsFallbackEnabled && "speechSynthesis" in window && turn.text.trim()) {
      speakWithBrowser(turn.text, index);
    }
  }

  function speakWithBrowser(text: string, index: number) {
    if (!("speechSynthesis" in window)) return;
    const utterance = new SpeechSynthesisUtterance(text);
    const hasPersianChars = /[\u0600-\u06FF]/.test(text);
    utterance.lang = hasPersianChars ? "fa-IR" : lang === "fa" ? "fa-IR" : "en-US";
    utterance.onend = () => setPlayingTurnIdx(null);
    utterance.onerror = () => setPlayingTurnIdx(null);
    setPlayingTurnIdx(index);
    window.speechSynthesis.speak(utterance);
  }

  // Auto-play the newest agent turn on active calls
  useEffect(() => {
    if (!currentTrace || currentTrace.status !== "active") return;
    const lastIdx = currentTrace.transcript.length - 1;
    if (lastIdx < 0) return;
    const lastTurn = currentTrace.transcript[lastIdx];
    if (lastTurn.role !== "agent") return;

    const key = `${currentTrace.call_id}:${lastIdx}:${lastTurn.text}`;
    if (lastAutoPlayedKeyRef.current === key) return;
    lastAutoPlayedKeyRef.current = key;

    if (lastTurn.audio_base64 || ttsFallbackEnabled) {
      playAgentTurn(lastTurn, lastIdx);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentTrace?.call_id, currentTrace?.transcript.length]);

  async function handleLaunchSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLauncherValidationError(null);
    onClearError();

    const targetNumber = useCustomNumber
      ? customNumber.trim()
      : (selectedNumber || customNumber).trim();

    if (!targetNumber) {
      setLauncherValidationError(t.studio.numberRequiredError);
      return;
    }

    await onStartCall(
      targetNumber,
      selectedPromptVersion || activePromptVersion || undefined,
    );
  }

  async function startRecording() {
    setMicError(null);
    onClearError();

    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices ||
      !navigator.mediaDevices.getUserMedia ||
      typeof MediaRecorder === "undefined"
    ) {
      setMicError(t.studio.micUnavailable);
      setFallbackOpen(true);
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;
      chunksRef.current = [];

      const mimeType = MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
        ? "audio/webm;codecs=opus"
        : MediaRecorder.isTypeSupported("audio/webm")
          ? "audio/webm"
          : "";

      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);

      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      recorder.onstop = async () => {
        if (timerRef.current) {
          window.clearInterval(timerRef.current);
          timerRef.current = null;
        }
        stream.getTracks().forEach((tr) => tr.stop());
        mediaStreamRef.current = null;

        const blobType = recorder.mimeType || "audio/webm";
        const rawBlob = new Blob(chunksRef.current, { type: blobType });
        let audioBlob: Blob = rawBlob;
        try {
          if (rawBlob.size > 0) {
            audioBlob = await blobToWavFile(rawBlob, "recording.wav");
          }
        } catch {
          audioBlob = rawBlob;
        }
        chunksRef.current = [];
        setIsRecording(false);
        setRecordingSeconds(0);

        if (audioBlob.size > 0) {
          await onSendTurn({ audio: audioBlob });
        }
      };

      recorder.start();
      setIsRecording(true);
      setRecordingSeconds(0);
      timerRef.current = window.setInterval(() => {
        setRecordingSeconds((prev) => prev + 1);
      }, 1000);
    } catch (err) {
      if (err instanceof DOMException && err.name === "NotAllowedError") {
        setMicError(t.studio.micPermissionDenied);
      } else {
        setMicError(t.studio.micUnavailable);
      }
      setFallbackOpen(true);
    }
  }

  function stopRecording() {
    if (
      mediaRecorderRef.current &&
      mediaRecorderRef.current.state !== "inactive"
    ) {
      mediaRecorderRef.current.stop();
    }
  }

  async function handleFallbackSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedFile && !transcriptOverride.trim()) return;
    onClearError();

    await onSendTurn({
      audio: selectedFile ?? undefined,
      transcript_override: transcriptOverride.trim() || undefined,
    });

    setSelectedFile(null);
    setTranscriptOverride("");
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }

  const isCallActive = currentTrace?.status === "active";
  const isCallBlocked = currentTrace?.status === "blocked";
  const isCallCompleted = currentTrace?.status === "completed";
  const isBusy = startingCall || sendingTurn || endingCall;

  return (
    <div className="flex h-full min-h-0 flex-1 flex-col gap-4">
      {/* Top Compact Strip: Launcher + 6-Step Live Pipeline Stepper */}
      <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:border-slate-800 dark:bg-[#111827]">
        <form
          onSubmit={handleLaunchSubmit}
          className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between"
        >
          <div className="grid flex-1 grid-cols-1 gap-3 sm:grid-cols-12">
            {/* Number selector / custom input */}
            <div className="sm:col-span-6 lg:col-span-5">
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <label
                  htmlFor="launcher-number"
                  className="text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  {useCustomNumber || eligibleNumbers.length === 0
                    ? t.studio.customNumberMode
                    : t.studio.selectEligible}
                </label>
                {eligibleNumbers.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setUseCustomNumber((prev) => !prev);
                      setLauncherValidationError(null);
                    }}
                    className="text-[11px] font-medium text-[#2563EB] hover:underline dark:text-blue-400"
                  >
                    {useCustomNumber
                      ? t.studio.selectEligible
                      : t.studio.customNumberMode}
                  </button>
                )}
              </div>

              {useCustomNumber || eligibleNumbers.length === 0 ? (
                <input
                  id="launcher-number"
                  type="text"
                  dir="ltr"
                  value={customNumber}
                  onChange={(e) => setCustomNumber(e.target.value)}
                  placeholder={t.studio.customNumberPlaceholder}
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 font-mono text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#0F2744] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-blue-500"
                />
              ) : (
                <select
                  id="launcher-number"
                  dir="ltr"
                  value={selectedNumber}
                  onChange={(e) => setSelectedNumber(e.target.value)}
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 font-mono text-xs text-slate-900 focus:border-[#0F2744] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:focus:border-blue-500"
                >
                  {eligibleNumbers.map((row) => (
                    <option key={row.id} value={row.number}>
                      {row.number}
                    </option>
                  ))}
                </select>
              )}
            </div>

            {/* Prompt version */}
            <div className="sm:col-span-6 lg:col-span-3">
              <label
                htmlFor="launcher-prompt"
                className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                {t.studio.promptVersion}
              </label>
              <select
                id="launcher-prompt"
                dir="ltr"
                value={selectedPromptVersion}
                onChange={(e) => setSelectedPromptVersion(e.target.value)}
                disabled={prompts.length === 0 && !activePromptVersion}
                className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 font-mono text-xs text-slate-900 disabled:bg-slate-50 disabled:text-slate-400 focus:border-[#0F2744] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:disabled:bg-slate-800/50 dark:disabled:text-slate-500"
              >
                {prompts.length > 0 ? (
                  prompts.map((p) => (
                    <option key={p.version} value={p.version}>
                      {p.version}
                    </option>
                  ))
                ) : (
                  <option value={activePromptVersion || ""}>
                    {activePromptVersion || "—"}
                  </option>
                )}
              </select>
            </div>

            {/* Primary CTA */}
            <div className="flex items-end gap-2 sm:col-span-12 lg:col-span-4">
              <button
                type="submit"
                disabled={isBusy || isRecording}
                className="inline-flex h-9 flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-[#0F2744] px-4 text-xs font-medium text-white transition-colors hover:bg-[#183861] disabled:cursor-not-allowed disabled:opacity-50 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white"
              >
                {startingCall ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <PhoneCall className="h-3.5 w-3.5" />
                )}
                <span>
                  {startingCall ? t.studio.startingCall : t.studio.startCall}
                </span>
              </button>

              <button
                type="button"
                onClick={onOpenInspectorMobile}
                aria-label={t.app.toggleInspector}
                className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 xl:hidden dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <FileSearch className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{t.app.toggleInspector}</span>
              </button>
            </div>
          </div>
        </form>

        {launcherValidationError && (
          <p className="mt-2 text-xs text-[#B91C1C] dark:text-rose-400">
            {launcherValidationError}
          </p>
        )}

        <div className="mt-4 border-t border-slate-100 pt-3.5 dark:border-slate-800">
          <PipelineStepper t={t} steps={pipelineSteps} />
        </div>
      </section>

      {/* Center Multi-Turn Spoken Conversation Card */}
      <section className="flex min-h-[280px] flex-1 flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:border-slate-800 dark:bg-[#111827]">
        {/* Transcript Sub-header */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-2.5 dark:border-slate-800">
          <div className="flex min-w-0 items-center gap-2">
            {currentTrace ? (
              <>
                <span
                  dir="ltr"
                  className="font-mono text-xs font-semibold text-slate-900 dark:text-slate-100"
                >
                  {currentTrace.number}
                </span>
                <span className="text-slate-300 dark:text-slate-600">·</span>
                <span
                  dir="ltr"
                  className="font-mono text-[11px] text-slate-500 dark:text-slate-400"
                >
                  {currentTrace.call_id}
                </span>
              </>
            ) : (
              <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                {t.studio.launcherTitle}
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={() => {
              stopAllAudio();
              setTtsFallbackEnabled((prev) => !prev);
            }}
            aria-pressed={ttsFallbackEnabled}
            title={t.studio.browserTtsHint}
            className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border px-2.5 py-1 text-[11px] font-medium transition-colors ${
              ttsFallbackEnabled
                ? "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                : "border-slate-200 bg-white text-slate-400 hover:text-slate-600 dark:border-slate-800 dark:bg-transparent dark:text-slate-500"
            }`}
          >
            {ttsFallbackEnabled ? (
              <Volume2 className="h-3.5 w-3.5 text-[#0F2744] dark:text-blue-400" />
            ) : (
              <VolumeX className="h-3.5 w-3.5" />
            )}
            <span>{t.studio.browserTtsFallback}</span>
          </button>
        </div>

        {/* Inline Error or Offline Notices */}
        {(studioError || healthStatus === "disconnected") && (
          <div className="space-y-2 border-b border-slate-100 bg-slate-50/70 px-4 py-2.5 dark:border-slate-800 dark:bg-slate-900/40">
            {healthStatus === "disconnected" && (
              <div className="flex items-center justify-between gap-3 text-xs text-[#B45309] dark:text-amber-300">
                <div className="flex min-w-0 items-center gap-2">
                  <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                  <span className="leading-snug">
                    {t.studio.backendOfflineNotice
                      .split("/api")
                      .map((part, idx, arr) =>
                        idx < arr.length - 1 ? (
                          <span key={idx}>
                            {part}
                            <span dir="ltr" className="font-mono font-medium">
                              /api
                            </span>
                          </span>
                        ) : (
                          <span key={idx}>{part}</span>
                        ),
                      )}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={onRetryHealth}
                  className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-md border border-amber-300/80 bg-white px-2.5 py-1 text-[11px] font-medium text-[#B45309] hover:bg-amber-50 dark:border-amber-800 dark:bg-slate-900 dark:text-amber-300 dark:hover:bg-amber-950/40"
                >
                  <RotateCcw className="h-3 w-3" />
                  <span>{t.app.retry}</span>
                </button>
              </div>
            )}

            {studioError && (
              <div className="flex items-center justify-between gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-[#B91C1C] dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300">
                <span>{studioError}</span>
                <button
                  type="button"
                  onClick={onClearError}
                  aria-label={t.app.close}
                  className="rounded p-0.5 hover:bg-rose-100 dark:hover:bg-rose-900/50"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </div>
        )}

        {/* Scrolling Transcript */}
        <div className="flex-1 space-y-5 overflow-y-auto px-4 py-5 sm:px-6">
          {!currentTrace || currentTrace.transcript.length === 0 ? (
            <div className="flex h-full min-h-[220px] flex-col items-center justify-center text-center">
              <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-400 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-500">
                <Mic className="h-5 w-5" />
              </div>
              <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
                {isCallBlocked
                  ? t.studio.callBlockedNotice
                  : t.studio.transcriptEmptyTitle}
              </p>
              <p className="mt-1.5 max-w-md text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                {isCallBlocked
                  ? currentTrace?.gate_result.reason
                  : t.studio.transcriptEmptyBody}
              </p>
            </div>
          ) : (
            currentTrace.transcript.map((turn, idx) => {
              const isAgent = turn.role === "agent";
              const isPlaying = playingTurnIdx === idx;
              const tooltipParts: string[] = [];
              if (typeof turn.stt_duration_ms === "number") {
                tooltipParts.push(
                  `${t.studio.sttLabel}: ${Math.round(turn.stt_duration_ms)} ms`,
                );
              }
              if (typeof turn.llm_duration_ms === "number") {
                tooltipParts.push(
                  `${t.studio.llmLabel}: ${Math.round(turn.llm_duration_ms)} ms`,
                );
              }
              if (tooltipParts.length === 0) {
                tooltipParts.push(
                  `${t.studio.totalLabel}: ${Math.round(turn.total_duration_ms)} ms`,
                );
              }

              return (
                <div
                  key={`${idx}-${turn.role}-${turn.timestamp ?? ""}`}
                  className={`flex gap-3 ${isAgent ? "justify-start" : "justify-end"}`}
                >
                  {isAgent && (
                    <div
                      aria-hidden="true"
                      className="mt-5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-[#0F2744] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                    >
                      <Bot className="h-4 w-4" />
                    </div>
                  )}

                  <div
                    className={`flex max-w-[82%] flex-col gap-1 sm:max-w-[74%] ${
                      isAgent ? "items-start" : "items-end"
                    }`}
                  >
                    {/* Latency badge directly ABOVE every message bubble */}
                    <div className="flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                      <span className="font-medium">
                        {isAgent ? t.studio.roleAgent : t.studio.roleUser}
                      </span>
                      <span
                        dir="ltr"
                        title={tooltipParts.join(" · ")}
                        className="cursor-help rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono text-[10px] font-medium text-slate-600 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-300"
                      >
                        {formatDurationMs(turn.total_duration_ms)}
                      </span>
                    </div>

                    <div
                      className={`rounded-xl border px-3.5 py-2.5 text-sm leading-relaxed ${
                        isAgent
                          ? "border-slate-200 bg-slate-50 text-slate-900 dark:border-slate-800 dark:bg-slate-900/70 dark:text-slate-100"
                          : "border-[#0F2744] bg-[#0F2744] text-white dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                      }`}
                    >
                      <p className="whitespace-pre-wrap break-words">
                        {turn.text}
                      </p>

                      {isAgent &&
                        (turn.audio_base64 ||
                          (ttsFallbackEnabled && "speechSynthesis" in window)) && (
                          <div className="mt-2 flex items-center gap-2 border-t border-slate-200/70 pt-2 dark:border-slate-700/70">
                            <button
                              type="button"
                              onClick={() =>
                                isPlaying
                                  ? stopAllAudio()
                                  : playAgentTurn(turn, idx)
                              }
                              className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium text-[#0F2744] transition-colors hover:bg-slate-200/70 dark:text-blue-300 dark:hover:bg-slate-700/60"
                            >
                              {isPlaying ? (
                                <>
                                  <Square className="h-3 w-3 fill-current" />
                                  <span>{t.studio.stopSpeech}</span>
                                </>
                              ) : (
                                <>
                                  <Play className="h-3 w-3 fill-current" />
                                  <span>
                                    {turn.audio_base64
                                      ? t.studio.replayAudio
                                      : t.studio.playAudio}
                                  </span>
                                </>
                              )}
                            </button>
                          </div>
                        )}
                    </div>
                  </div>

                  {!isAgent && (
                    <div
                      aria-hidden="true"
                      className="mt-5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                    >
                      <User className="h-4 w-4" />
                    </div>
                  )}
                </div>
              );
            })
          )}

          {sendingTurn && (
            <div className="flex items-center gap-2 text-xs text-[#2563EB] dark:text-blue-400">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              <span>{t.studio.sendingTurn}</span>
            </div>
          )}

          {shouldEndSignal && isCallActive && (
            <div className="rounded-lg border border-blue-200 bg-blue-50/70 px-3 py-2 text-xs text-[#2563EB] dark:border-blue-900/60 dark:bg-blue-950/30 dark:text-blue-300">
              {t.studio.shouldEndHint}
            </div>
          )}

          {lastSafetyFlags.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#B45309] dark:text-amber-300">
              <span className="font-medium">{t.studio.safetyFlagsLabel}:</span>
              {lastSafetyFlags.map((flag, i) => (
                <span
                  key={`${flag}-${i}`}
                  dir="ltr"
                  className="rounded border border-amber-200 bg-amber-50 px-1.5 py-0.5 font-mono text-[10px] dark:border-amber-900/60 dark:bg-amber-950/40"
                >
                  {flag}
                </span>
              ))}
            </div>
          )}

          {isCallBlocked && currentTrace && currentTrace.transcript.length > 0 && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-[#B91C1C] dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300">
              {t.studio.callBlockedNotice} — {currentTrace.gate_result.reason}
            </div>
          )}

          {isCallCompleted && (
            <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5 text-xs text-[#15803D] dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-300">
              {t.studio.callCompletedNotice}
            </div>
          )}

          <div ref={transcriptEndRef} />
        </div>

        {/* Bottom Input Dock */}
        <div className="border-t border-slate-200 bg-slate-50/50 p-3.5 dark:border-slate-800 dark:bg-slate-900/40">
          {micError && (
            <p className="mb-2.5 rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 text-[11px] text-[#B45309] dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300">
              {micError}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2">
              {/* Primary Microphone Record Button */}
              <button
                type="button"
                onClick={isRecording ? stopRecording : startRecording}
                disabled={!isCallActive || sendingTurn || endingCall}
                className={`inline-flex h-10 items-center gap-2 whitespace-nowrap rounded-lg px-4 text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${
                  isRecording
                    ? "bg-[#B91C1C] text-white hover:bg-rose-800"
                    : "bg-[#0F2744] text-white hover:bg-[#183861] dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white"
                }`}
              >
                {isRecording ? (
                  <>
                    <span
                      aria-hidden="true"
                      className="h-2 w-2 rounded-full bg-white animate-pulse"
                    />
                    <Square className="h-3.5 w-3.5 fill-current" />
                    <span>{t.studio.recordStop}</span>
                    <span dir="ltr" className="font-mono text-[11px]">
                      {formatRecordingTimer(recordingSeconds)}
                    </span>
                  </>
                ) : (
                  <>
                    <Mic className="h-4 w-4" />
                    <span>{t.studio.recordStart}</span>
                  </>
                )}
              </button>

              {/* Expandable Fallback Toggle */}
              <button
                type="button"
                onClick={() => setFallbackOpen((prev) => !prev)}
                aria-expanded={fallbackOpen}
                className="inline-flex h-10 items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <Paperclip className="h-3.5 w-3.5 text-slate-500 dark:text-slate-400" />
                <span>{t.studio.fallbackToggle}</span>
                {fallbackOpen ? (
                  <ChevronUp className="h-3.5 w-3.5 text-slate-400" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
                )}
              </button>
            </div>

            {/* End Call & Extract Intent */}
            <button
              type="button"
              onClick={onEndCall}
              disabled={!isCallActive || isRecording || sendingTurn || endingCall}
              className="inline-flex h-10 items-center gap-2 whitespace-nowrap rounded-lg border border-slate-300 bg-white px-4 text-xs font-medium text-slate-900 transition-colors hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-45 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
            >
              {endingCall ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <PhoneOff className="h-3.5 w-3.5 text-[#B91C1C] dark:text-rose-400" />
              )}
              <span>
                {endingCall ? t.studio.endingCall : t.studio.endCallExtract}
              </span>
            </button>
          </div>

          {/* Secondary Expandable Drawer: Upload Audio / Text Override */}
          {fallbackOpen && (
            <form
              onSubmit={handleFallbackSubmit}
              className="mt-3 grid grid-cols-1 gap-3 rounded-lg border border-slate-200 bg-white p-3 sm:grid-cols-12 dark:border-slate-800 dark:bg-[#111827]"
            >
              <div className="sm:col-span-4">
                <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-300">
                  {t.studio.uploadAudioLabel}
                </label>
                <div className="flex items-center gap-2">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="audio/*"
                    onChange={(e) =>
                      setSelectedFile(e.target.files?.[0] ?? null)
                    }
                    className="block w-full text-[11px] text-slate-600 file:me-2 file:rounded-md file:border-0 file:bg-slate-100 file:px-2.5 file:py-1.5 file:text-[11px] file:font-medium file:text-slate-700 hover:file:bg-slate-200 dark:text-slate-300 dark:file:bg-slate-800 dark:file:text-slate-200 dark:hover:file:bg-slate-700"
                  />
                  {selectedFile && (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedFile(null);
                        if (fileInputRef.current) fileInputRef.current.value = "";
                      }}
                      aria-label={t.studio.clearFile}
                      className="rounded p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>

              <div className="sm:col-span-6">
                <label
                  htmlFor="transcript-override"
                  className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-300"
                >
                  {t.studio.transcriptOverrideLabel}
                </label>
                <input
                  id="transcript-override"
                  type="text"
                  value={transcriptOverride}
                  onChange={(e) => setTranscriptOverride(e.target.value)}
                  placeholder={t.studio.transcriptOverridePlaceholder}
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#0F2744] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:placeholder:text-slate-500"
                />
              </div>

              <div className="flex items-end sm:col-span-2">
                <button
                  type="submit"
                  disabled={
                    !isCallActive ||
                    sendingTurn ||
                    endingCall ||
                    (!selectedFile && !transcriptOverride.trim())
                  }
                  className="inline-flex h-9 w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-[#0F2744] px-3 text-xs font-medium text-white transition-colors hover:bg-[#183861] disabled:cursor-not-allowed disabled:opacity-45 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white"
                >
                  <Send className="h-3.5 w-3.5" />
                  <span>{t.studio.sendFallbackTurn}</span>
                </button>
              </div>
            </form>
          )}
        </div>
      </section>
    </div>
  );
}
