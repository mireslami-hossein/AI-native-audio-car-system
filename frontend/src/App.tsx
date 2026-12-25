import { useCallback, useEffect, useMemo, useState } from "react";
import { FlaskConical, ListOrdered, Mic } from "lucide-react";
import * as api from "./api/client";
import { CallSidebar } from "./components/CallSidebar";
import { NumbersTab } from "./components/NumbersTab";
import { PromptsEvalTab } from "./components/PromptsEvalTab";
import { TopBar } from "./components/TopBar";
import { TraceInspector } from "./components/TraceInspector";
import { VoiceStudio } from "./components/VoiceStudio";
import { translations } from "./i18n";
import type {
  AppTab,
  CallTrace,
  CreatePromptPayload,
  DailyJobRunResponse,
  EvalRunResult,
  EvalVersionSummary,
  HealthResponse,
  Language,
  PhoneFlag,
  PhoneNumberRow,
  PromptVersion,
  SchedulerStatus,
  ThemeMode,
} from "./types";
import {
  derivePipelineSteps,
  loadLocalCalls,
  mergeCallHistories,
  saveLocalCalls,
} from "./utils/stateHelpers";

const LANG_STORAGE_KEY = "car_voice_agent_lang_v1";
const THEME_STORAGE_KEY = "car_voice_agent_theme_v1";

export default function App() {
  const [lang, setLang] = useState<Language>(() => {
    try {
      const saved = window.localStorage.getItem(LANG_STORAGE_KEY);
      return saved === "en" ? "en" : "fa";
    } catch {
      return "fa";
    }
  });

  const [theme, setTheme] = useState<ThemeMode>(() => {
    try {
      const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
      return saved === "dark" ? "dark" : "light";
    } catch {
      return "light";
    }
  });

  const [activeTab, setActiveTab] = useState<AppTab>("studio");
  const [sidebarOpen, setSidebarOpen] = useState<boolean>(() =>
    typeof window !== "undefined" ? window.innerWidth >= 1024 : true,
  );
  const [inspectorOpenMobile, setInspectorOpenMobile] = useState(false);

  // Health state
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [healthStatus, setHealthStatus] = useState<
    "checking" | "connected" | "disconnected"
  >("checking");

  // Calls & studio state
  const [calls, setCalls] = useState<CallTrace[]>(() => loadLocalCalls());
  const [currentTrace, setCurrentTrace] = useState<CallTrace | null>(null);
  const [startingCall, setStartingCall] = useState(false);
  const [sendingTurn, setSendingTurn] = useState(false);
  const [endingCall, setEndingCall] = useState(false);
  const [lastSafetyFlags, setLastSafetyFlags] = useState<string[]>([]);
  const [shouldEndSignal, setShouldEndSignal] = useState(false);
  const [studioError, setStudioError] = useState<string | null>(null);

  // Numbers & scheduler state
  const [numbers, setNumbers] = useState<PhoneNumberRow[]>([]);
  const [scheduler, setScheduler] = useState<SchedulerStatus | null>(null);
  const [numbersLoading, setNumbersLoading] = useState(false);
  const [numbersError, setNumbersError] = useState<string | null>(null);
  const [runningJob, setRunningJob] = useState(false);
  const [lastRunResult, setLastRunResult] =
    useState<DailyJobRunResponse | null>(null);

  // Prompts & eval state
  const [prompts, setPrompts] = useState<PromptVersion[]>([]);
  const [activePromptVersion, setActivePromptVersion] = useState<string>("");
  const [latestEval, setLatestEval] = useState<EvalRunResult | null>(null);
  const [evalHistory, setEvalHistory] = useState<EvalVersionSummary[]>([]);
  const [promptsLoading, setPromptsLoading] = useState(false);
  const [promptsError, setPromptsError] = useState<string | null>(null);
  const [runningEval, setRunningEval] = useState(false);

  const t = translations[lang];

  // Sync <html dir lang> and localStorage
  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === "fa" ? "rtl" : "ltr";
    try {
      window.localStorage.setItem(LANG_STORAGE_KEY, lang);
    } catch {
      // ignore storage errors
    }
  }, [lang]);

  // Sync Tailwind dark class on <html>
  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // ignore storage errors
    }
  }, [theme]);

  // Close overlay sidebar if viewport crosses down below lg breakpoint
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1024px)");
    const handleChange = (e: MediaQueryListEvent) => {
      if (!e.matches) {
        setSidebarOpen(false);
      }
    };
    mq.addEventListener("change", handleChange);
    return () => mq.removeEventListener("change", handleChange);
  }, []);

  // Persist merged call history locally
  useEffect(() => {
    saveLocalCalls(calls);
  }, [calls]);

  const upsertCall = useCallback((trace: CallTrace) => {
    setCalls((prev) => mergeCallHistories([trace], prev));
  }, []);

  const fetchHealth = useCallback(async () => {
    setHealthStatus("checking");
    try {
      const data = await api.getHealth();
      setHealth(data);
      setHealthStatus("connected");
      if (data.active_prompt_version) {
        setActivePromptVersion(data.active_prompt_version);
      }
      return true;
    } catch {
      setHealth(null);
      setHealthStatus("disconnected");
      return false;
    }
  }, []);

  const fetchCalls = useCallback(async () => {
    try {
      const data = await api.getCalls();
      setCalls((prev) => mergeCallHistories(data.calls ?? [], prev));
    } catch {
      // Keep local calls untouched when backend is offline
    }
  }, []);

  const fetchNumbers = useCallback(async () => {
    setNumbersLoading(true);
    setNumbersError(null);
    try {
      const data = await api.getNumbers();
      setNumbers(data.numbers ?? []);
      setScheduler(data.scheduler ?? null);
    } catch (err) {
      setNumbersError(err instanceof Error ? err.message : "Network error");
    } finally {
      setNumbersLoading(false);
    }
  }, []);

  const fetchPromptsAndEval = useCallback(async () => {
    setPromptsLoading(true);
    setPromptsError(null);
    try {
      const [promptsRes, evalRes] = await Promise.all([
        api.getPrompts(),
        api.getLatestEval(),
      ]);
      setPrompts(promptsRes.versions ?? []);
      if (promptsRes.active_version) {
        setActivePromptVersion(promptsRes.active_version);
      }
      setLatestEval(evalRes.latest ?? null);
      setEvalHistory(evalRes.history ?? []);
    } catch (err) {
      setPromptsError(err instanceof Error ? err.message : "Network error");
    } finally {
      setPromptsLoading(false);
    }
  }, []);

  const refreshAll = useCallback(async () => {
    const connected = await fetchHealth();
    if (connected) {
      await Promise.all([
        fetchCalls(),
        fetchNumbers(),
        fetchPromptsAndEval(),
      ]);
    } else {
      await Promise.all([fetchNumbers(), fetchPromptsAndEval()]);
    }
  }, [fetchHealth, fetchCalls, fetchNumbers, fetchPromptsAndEval]);

  useEffect(() => {
    void refreshAll();
  }, [refreshAll]);

  const handleSelectCall = useCallback(
    async (call: CallTrace) => {
      setCurrentTrace(call);
      setLastSafetyFlags([]);
      setShouldEndSignal(false);
      setStudioError(null);
      setActiveTab("studio");

      // Refresh full trace from API if connected
      if (healthStatus === "connected") {
        try {
          const fresh = await api.getCall(call.call_id);
          setCurrentTrace(fresh);
          upsertCall(fresh);
        } catch {
          // Keep selected local copy if fetch fails
        }
      }
    },
    [healthStatus, upsertCall],
  );

  const handleNewCall = useCallback(() => {
    setCurrentTrace(null);
    setLastSafetyFlags([]);
    setShouldEndSignal(false);
    setStudioError(null);
    setActiveTab("studio");
    if (typeof window !== "undefined" && window.innerWidth < 1024) {
      setSidebarOpen(false);
    }
  }, []);

  const handleStartCall = useCallback(
    async (number: string, promptVersion?: string) => {
      setStartingCall(true);
      setStudioError(null);
      setLastSafetyFlags([]);
      setShouldEndSignal(false);

      try {
        const res = await api.startCall({
          number,
          prompt_version: promptVersion,
        });

        const nextTrace: CallTrace = res.trace
          ? res.trace
          : {
              call_id: res.call_id,
              number: res.number,
              prompt_version: res.prompt_version,
              status: res.allowed ? "active" : "blocked",
              transcript: res.opening_turn ? [res.opening_turn] : [],
              intent: null,
              gate_result: res.gate_result,
              db_result: {
                written: false,
                reason: res.allowed
                  ? "Pending end-of-call extraction"
                  : res.gate_result.reason,
              },
              created_at: new Date().toISOString(),
            };

        setCurrentTrace(nextTrace);
        upsertCall(nextTrace);
      } catch (err) {
        setStudioError(err instanceof Error ? err.message : t.app.requestFailed);
      } finally {
        setStartingCall(false);
      }
    },
    [t.app.requestFailed, upsertCall],
  );

  const handleSendTurn = useCallback(
    async (params: { audio?: File | Blob; transcript_override?: string }) => {
      if (!currentTrace || currentTrace.status !== "active") return;
      setSendingTurn(true);
      setStudioError(null);

      try {
        const res = await api.sendCallTurn(currentTrace.call_id, params);
        const updatedTrace: CallTrace = {
          ...currentTrace,
          transcript: [
            ...currentTrace.transcript,
            res.user_turn,
            res.agent_turn,
          ],
        };
        setCurrentTrace(updatedTrace);
        upsertCall(updatedTrace);
        setLastSafetyFlags(res.safety_flags ?? []);
        setShouldEndSignal(Boolean(res.should_end));
      } catch (err) {
        setStudioError(err instanceof Error ? err.message : t.app.requestFailed);
      } finally {
        setSendingTurn(false);
      }
    },
    [currentTrace, t.app.requestFailed, upsertCall],
  );

  const handleEndCall = useCallback(async () => {
    if (!currentTrace) return;
    setEndingCall(true);
    setStudioError(null);

    try {
      const completedTrace = await api.endCall(currentTrace.call_id);
      setCurrentTrace(completedTrace);
      upsertCall(completedTrace);
      setShouldEndSignal(false);
      void fetchNumbers();
    } catch (err) {
      setStudioError(err instanceof Error ? err.message : t.app.requestFailed);
    } finally {
      setEndingCall(false);
    }
  }, [currentTrace, fetchNumbers, t.app.requestFailed, upsertCall]);

  const handleAddNumber = useCallback(
    async (number: string, flag: PhoneFlag) => {
      const created = await api.addNumber({ number, flag });
      setNumbers((prev) => [...prev, created]);
    },
    [],
  );

  const handleUpdateFlag = useCallback(async (id: number, flag: PhoneFlag) => {
    const updated = await api.updateNumberFlag(id, flag);
    setNumbers((prev) => prev.map((row) => (row.id === id ? updated : row)));
  }, []);

  const handleRunDailyJob = useCallback(async () => {
    setRunningJob(true);
    setNumbersError(null);
    try {
      const result = await api.runDailyJob();
      setLastRunResult(result);
      await Promise.all([fetchNumbers(), fetchCalls()]);
    } catch (err) {
      setNumbersError(err instanceof Error ? err.message : t.app.requestFailed);
    } finally {
      setRunningJob(false);
    }
  }, [fetchCalls, fetchNumbers, t.app.requestFailed]);

  const handleCreatePrompt = useCallback(
    async (payload: CreatePromptPayload) => {
      await api.createPrompt(payload);
      await fetchPromptsAndEval();
    },
    [fetchPromptsAndEval],
  );

  const handleActivatePrompt = useCallback(
    async (version: string) => {
      const res = await api.activatePrompt(version);
      setActivePromptVersion(res.active_version);
      await fetchPromptsAndEval();
    },
    [fetchPromptsAndEval],
  );

  const handleRunEval = useCallback(
    async (promptVersion?: string) => {
      setRunningEval(true);
      setPromptsError(null);
      try {
        const run = await api.runEval(promptVersion);
        setLatestEval(run);
        if (run.cases?.length) {
          setCalls((prev) => mergeCallHistories(run.cases, prev));
        }
        await fetchPromptsAndEval();
      } catch (err) {
        setPromptsError(
          err instanceof Error ? err.message : t.app.requestFailed,
        );
      } finally {
        setRunningEval(false);
      }
    },
    [fetchPromptsAndEval, t.app.requestFailed],
  );

  const handleInspectEvalTrace = useCallback(
    (trace: CallTrace) => {
      setCurrentTrace(trace);
      upsertCall(trace);
      setLastSafetyFlags([]);
      setShouldEndSignal(false);
      setActiveTab("studio");
      if (typeof window !== "undefined" && window.innerWidth < 1280) {
        setInspectorOpenMobile(true);
      }
    },
    [upsertCall],
  );

  const pipelineSteps = useMemo(
    () =>
      derivePipelineSteps(currentTrace, {
        starting: startingCall,
        sendingTurn,
        ending: endingCall,
      }),
    [currentTrace, startingCall, sendingTurn, endingCall],
  );

  const tabItems: { id: AppTab; label: string; icon: typeof Mic }[] = [
    { id: "studio", label: t.tabs.studio, icon: Mic },
    { id: "numbers", label: t.tabs.numbers, icon: ListOrdered },
    { id: "prompts", label: t.tabs.prompts, icon: FlaskConical },
  ];

  return (
    <div className="flex min-h-screen flex-col bg-[#F8FAFC] text-[#0F172A] dark:bg-[#0B1120] dark:text-[#F1F5F9]">
      <TopBar
        t={t}
        lang={lang}
        theme={theme}
        health={health}
        healthStatus={healthStatus}
        activePromptVersion={activePromptVersion}
        sidebarOpen={sidebarOpen}
        onToggleSidebar={() => setSidebarOpen((prev) => !prev)}
        onToggleLang={() => setLang((prev) => (prev === "fa" ? "en" : "fa"))}
        onToggleTheme={() =>
          setTheme((prev) => (prev === "light" ? "dark" : "light"))
        }
        onRetryHealth={refreshAll}
      />

      <div
        className={`flex min-h-0 flex-1 ${
          activeTab === "studio" ? "lg:h-[calc(100vh-3.5rem)] lg:overflow-hidden" : ""
        }`}
      >
        <CallSidebar
          t={t}
          calls={calls}
          selectedCallId={currentTrace?.call_id ?? null}
          open={sidebarOpen}
          onCloseMobile={() => setSidebarOpen(false)}
          onSelectCall={handleSelectCall}
          onNewCall={handleNewCall}
        />

        <main className="flex min-w-0 flex-1 flex-col">
          {/* Segmented 3-Tab Navigation */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white/70 px-4 py-2.5 sm:px-6 dark:border-slate-800 dark:bg-[#111827]/60">
            <div
              role="tablist"
              aria-label={t.app.title}
              className="inline-flex max-w-full items-center gap-1 overflow-x-auto rounded-lg border border-slate-200 bg-slate-100/80 p-1 dark:border-slate-800 dark:bg-slate-900"
            >
              {tabItems.map((tab) => {
                const Icon = tab.icon;
                const isActive = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    role="tab"
                    type="button"
                    aria-selected={isActive}
                    onClick={() => setActiveTab(tab.id)}
                    className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                      isActive
                        ? "bg-white text-[#0F2744] shadow-xs dark:bg-slate-800 dark:text-slate-100"
                        : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            <p className="hidden text-[11px] text-slate-400 md:block dark:text-slate-500">
              {t.app.courseNote}
            </p>
          </div>

          {/* Tab Content */}
          <div
            className={`flex min-h-0 flex-1 flex-col p-4 sm:p-5 ${
              activeTab === "studio" ? "lg:overflow-hidden" : ""
            }`}
          >
            {activeTab === "studio" && (
              <VoiceStudio
                t={t}
                lang={lang}
                healthStatus={healthStatus}
                numbers={numbers}
                prompts={prompts}
                activePromptVersion={activePromptVersion}
                currentTrace={currentTrace}
                pipelineSteps={pipelineSteps}
                startingCall={startingCall}
                sendingTurn={sendingTurn}
                endingCall={endingCall}
                lastSafetyFlags={lastSafetyFlags}
                shouldEndSignal={shouldEndSignal}
                studioError={studioError}
                onClearError={() => setStudioError(null)}
                onStartCall={handleStartCall}
                onSendTurn={handleSendTurn}
                onEndCall={handleEndCall}
                onOpenInspectorMobile={() => setInspectorOpenMobile(true)}
                onRetryHealth={refreshAll}
              />
            )}

            {activeTab === "numbers" && (
              <NumbersTab
                t={t}
                numbers={numbers}
                scheduler={scheduler}
                loading={numbersLoading}
                error={numbersError}
                lastRunResult={lastRunResult}
                runningJob={runningJob}
                onRefresh={fetchNumbers}
                onAddNumber={handleAddNumber}
                onUpdateFlag={handleUpdateFlag}
                onRunDailyJob={handleRunDailyJob}
              />
            )}

            {activeTab === "prompts" && (
              <PromptsEvalTab
                t={t}
                theme={theme}
                prompts={prompts}
                activePromptVersion={activePromptVersion}
                latestEval={latestEval}
                evalHistory={evalHistory}
                loading={promptsLoading}
                error={promptsError}
                runningEval={runningEval}
                onRefresh={fetchPromptsAndEval}
                onCreatePrompt={handleCreatePrompt}
                onActivatePrompt={handleActivatePrompt}
                onRunEval={handleRunEval}
                onInspectTrace={handleInspectEvalTrace}
              />
            )}
          </div>
        </main>

        {/* Right Explainable Trace Inspector (shown on Voice Call Studio) */}
        {activeTab === "studio" && (
          <TraceInspector
            t={t}
            trace={currentTrace}
            openMobile={inspectorOpenMobile}
            onCloseMobile={() => setInspectorOpenMobile(false)}
          />
        )}
      </div>
    </div>
  );
}
