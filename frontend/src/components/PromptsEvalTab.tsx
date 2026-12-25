import { useEffect, useState } from "react";
import {
  AlertCircle,
  BarChart3,
  Check,
  CheckCircle2,
  Copy,
  FileSearch,
  Loader2,
  Play,
  RefreshCw,
  Save,
  XCircle,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { EVAL_CASE_IDS, type Translations } from "../i18n";
import type {
  CallTrace,
  CreatePromptPayload,
  EvalCaseId,
  EvalRunResult,
  EvalVersionSummary,
  PromptVersion,
  ThemeMode,
} from "../types";
import { formatDurationMs, formatTimestampLtr } from "../utils/stateHelpers";
import {
  formatEvalSuiteTraces,
  formatOfficialTrace,
} from "../utils/traceFormatter";

interface PromptsEvalTabProps {
  t: Translations;
  theme: ThemeMode;
  prompts: PromptVersion[];
  activePromptVersion: string;
  latestEval: EvalRunResult | null;
  evalHistory: EvalVersionSummary[];
  loading: boolean;
  error: string | null;
  runningEval: boolean;
  onRefresh: () => Promise<void>;
  onCreatePrompt: (payload: CreatePromptPayload) => Promise<void>;
  onActivatePrompt: (version: string) => Promise<void>;
  onRunEval: (promptVersion?: string) => Promise<void>;
  onInspectTrace: (trace: CallTrace) => void;
}

export function PromptsEvalTab({
  t,
  theme,
  prompts,
  activePromptVersion,
  latestEval,
  evalHistory,
  loading,
  error,
  runningEval,
  onRefresh,
  onCreatePrompt,
  onActivatePrompt,
  onRunEval,
  onInspectTrace,
}: PromptsEvalTabProps) {
  const [selectedVersion, setSelectedVersion] = useState<string>("");
  const [draftVersion, setDraftVersion] = useState("");
  const [draftNotes, setDraftNotes] = useState("");
  const [draftContent, setDraftContent] = useState("");
  const [draftFixed, setDraftFixed] = useState<EvalCaseId[]>([]);
  const [draftBroke, setDraftBroke] = useState<EvalCaseId[]>([]);
  const [setActiveOnSave, setSetActiveOnSave] = useState(true);

  const [saving, setSaving] = useState(false);
  const [activating, setActivating] = useState(false);
  const [editorMessage, setEditorMessage] = useState<{
    kind: "success" | "error";
    text: string;
  } | null>(null);

  const [copiedCaseId, setCopiedCaseId] = useState<string | null>(null);
  const [copiedAll, setCopiedAll] = useState(false);

  useEffect(() => {
    if (prompts.length === 0) return;
    if (!selectedVersion) {
      const target =
        prompts.find((p) => p.version === activePromptVersion) ?? prompts[0];
      loadIntoEditor(target);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prompts, activePromptVersion]);

  function loadIntoEditor(prompt: PromptVersion) {
    setSelectedVersion(prompt.version);
    setDraftVersion(prompt.version);
    setDraftNotes(prompt.notes);
    setDraftContent(prompt.content);
    setDraftFixed(prompt.fixed_cases ?? []);
    setDraftBroke(prompt.broke_cases ?? []);
    setEditorMessage(null);
  }

  function toggleCase(
    list: EvalCaseId[],
    setter: (next: EvalCaseId[]) => void,
    caseId: EvalCaseId,
  ) {
    if (list.includes(caseId)) {
      setter(list.filter((id) => id !== caseId));
    } else {
      setter([...list, caseId]);
    }
  }

  async function handleSaveNewVersion(e: React.FormEvent) {
    e.preventDefault();
    setEditorMessage(null);

    if (!draftVersion.trim() || !draftContent.trim()) {
      setEditorMessage({ kind: "error", text: t.prompts.validationError });
      return;
    }

    setSaving(true);
    try {
      await onCreatePrompt({
        version: draftVersion.trim(),
        content: draftContent,
        notes: draftNotes.trim(),
        fixed_cases: draftFixed,
        broke_cases: draftBroke,
        set_active: setActiveOnSave,
      });
      setSelectedVersion(draftVersion.trim());
      setEditorMessage({ kind: "success", text: t.prompts.versionSaved });
    } catch (err) {
      setEditorMessage({
        kind: "error",
        text: err instanceof Error ? err.message : t.app.requestFailed,
      });
    } finally {
      setSaving(false);
    }
  }

  async function handleActivateSelected() {
    const versionToActivate = selectedVersion || activePromptVersion;
    if (!versionToActivate) return;
    setEditorMessage(null);
    setActivating(true);
    try {
      await onActivatePrompt(versionToActivate);
      setEditorMessage({ kind: "success", text: t.prompts.versionActivated });
    } catch (err) {
      setEditorMessage({
        kind: "error",
        text: err instanceof Error ? err.message : t.app.requestFailed,
      });
    } finally {
      setActivating(false);
    }
  }

  async function handleCopySingleTrace(trace: CallTrace) {
    try {
      await navigator.clipboard.writeText(formatOfficialTrace(trace));
      setCopiedCaseId(trace.call_id);
      window.setTimeout(() => setCopiedCaseId(null), 1800);
    } catch {
      setCopiedCaseId(null);
    }
  }

  async function handleExportAll() {
    if (!latestEval) return;
    try {
      await navigator.clipboard.writeText(formatEvalSuiteTraces(latestEval));
      setCopiedAll(true);
      window.setTimeout(() => setCopiedAll(false), 2000);
    } catch {
      setCopiedAll(false);
    }
  }

  const caseTraceMap = new Map<EvalCaseId, CallTrace>();
  if (latestEval?.cases) {
    for (const c of latestEval.cases) {
      if (c.eval_case) {
        caseTraceMap.set(c.eval_case, c);
      }
    }
  }

  const chartData = evalHistory.map((item) => ({
    prompt_version: item.prompt_version,
    passed: item.passed,
    failed: Math.max(0, item.total - item.passed),
    avg_duration_ms: Math.round(item.avg_duration_ms),
  }));

  const isDark = theme === "dark";
  const axisTickColor = isDark ? "#94A3B8" : "#64748B";
  const gridColor = isDark ? "#1E293B" : "#E2E8F0";

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 pb-8">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            {t.prompts.title}
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            {t.prompts.subtitle}
          </p>
        </div>

        <button
          type="button"
          onClick={onRefresh}
          disabled={loading}
          className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
          />
          <span>{t.app.refresh}</span>
        </button>
      </div>

      {/* Offline Banner */}
      {error && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-3 text-xs text-[#B45309] dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-300">
          <div className="flex items-start gap-2.5">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <div>
              <p className="font-semibold">{t.prompts.offlineTitle}</p>
              <p className="mt-0.5 opacity-90">{t.prompts.offlineBody}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onRefresh}
            className="inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-md border border-amber-300 bg-white px-3 text-xs font-medium text-[#B45309] hover:bg-amber-50 dark:border-amber-800 dark:bg-slate-900 dark:text-amber-300"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>{t.app.retry}</span>
          </button>
        </div>
      )}

      {/* Top Split Layout: Versioned Prompt Manager */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Left: Version List */}
        <section className="rounded-xl border border-slate-200 bg-white p-4 lg:col-span-4 dark:border-slate-800 dark:bg-[#111827]">
          <h3 className="mb-3 text-xs font-semibold text-slate-900 dark:text-slate-100">
            {t.prompts.versionsTitle}
          </h3>

          {prompts.length === 0 ? (
            <div className="rounded-lg border border-dashed border-slate-200 px-4 py-8 text-center dark:border-slate-800">
              <p className="text-xs font-medium text-slate-700 dark:text-slate-300">
                {t.prompts.noVersionsTitle}
              </p>
              <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                {t.prompts.noVersionsBody}
              </p>
            </div>
          ) : (
            <ul className="space-y-2">
              {prompts.map((prompt) => {
                const isSelected = selectedVersion === prompt.version;
                const isActive = activePromptVersion === prompt.version;

                return (
                  <li key={prompt.version}>
                    <button
                      type="button"
                      onClick={() => loadIntoEditor(prompt)}
                      className={`w-full rounded-lg border p-3 text-start transition-colors ${
                        isSelected
                          ? "border-slate-400 bg-slate-50 dark:border-slate-600 dark:bg-slate-800/70"
                          : "border-slate-200 bg-white hover:bg-slate-50/70 dark:border-slate-800 dark:bg-slate-900/30 dark:hover:bg-slate-800/30"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          dir="ltr"
                          className="font-mono text-xs font-semibold text-slate-900 dark:text-slate-100"
                        >
                          {prompt.version}
                        </span>
                        {isActive && (
                          <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-[#15803D] dark:bg-emerald-950/50 dark:text-emerald-300">
                            {t.prompts.activeBadge}
                          </span>
                        )}
                      </div>

                      {prompt.notes && (
                        <p className="mt-1 line-clamp-2 text-[11px] text-slate-600 dark:text-slate-400">
                          {prompt.notes}
                        </p>
                      )}

                      <p
                        dir="ltr"
                        className="mt-1.5 font-mono text-[10px] text-slate-400 dark:text-slate-500"
                      >
                        {formatTimestampLtr(prompt.created_at)}
                      </p>

                      {((prompt.fixed_cases?.length ?? 0) > 0 ||
                        (prompt.broke_cases?.length ?? 0) > 0) && (
                        <div className="mt-2 flex flex-wrap gap-1">
                          {prompt.fixed_cases?.map((c) => (
                            <span
                              key={`fixed-${c}`}
                              dir="ltr"
                              className="rounded border border-emerald-200 bg-emerald-50/70 px-1.5 py-0.5 font-mono text-[10px] text-[#15803D] dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300"
                            >
                              {t.prompts.fixedLabel}: {c}
                            </span>
                          ))}
                          {prompt.broke_cases?.map((c) => (
                            <span
                              key={`broke-${c}`}
                              dir="ltr"
                              className="rounded border border-rose-200 bg-rose-50/70 px-1.5 py-0.5 font-mono text-[10px] text-[#B91C1C] dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300"
                            >
                              {t.prompts.brokeLabel}: {c}
                            </span>
                          ))}
                        </div>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* Right: Monospace Prompt Editor */}
        <section className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5 lg:col-span-8 dark:border-slate-800 dark:bg-[#111827]">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
              {t.prompts.editorTitle}
            </h3>

            {selectedVersion && selectedVersion !== activePromptVersion && (
              <button
                type="button"
                onClick={handleActivateSelected}
                disabled={activating || Boolean(error)}
                className="inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-lg border border-emerald-200 bg-emerald-50 px-3 text-[11px] font-medium text-[#15803D] transition-colors hover:bg-emerald-100 disabled:opacity-45 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300"
              >
                {activating ? (
                  <Loader2 className="h-3 w-3 animate-spin" />
                ) : (
                  <CheckCircle2 className="h-3 w-3" />
                )}
                <span>
                  {activating ? t.prompts.activating : t.prompts.activateButton}
                </span>
              </button>
            )}
          </div>

          <form onSubmit={handleSaveNewVersion} className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label
                  htmlFor="prompt-version-input"
                  className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  {t.prompts.versionField}
                </label>
                <input
                  id="prompt-version-input"
                  type="text"
                  dir="ltr"
                  value={draftVersion}
                  onChange={(e) => setDraftVersion(e.target.value)}
                  placeholder={t.prompts.versionPlaceholder}
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 font-mono text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#0F2744] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                />
              </div>
              <div className="sm:col-span-2">
                <label
                  htmlFor="prompt-notes-input"
                  className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  {t.prompts.notesField}
                </label>
                <input
                  id="prompt-notes-input"
                  type="text"
                  value={draftNotes}
                  onChange={(e) => setDraftNotes(e.target.value)}
                  placeholder={t.prompts.notesPlaceholder}
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#0F2744] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="prompt-content-input"
                className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                {t.prompts.contentField}
              </label>
              <textarea
                id="prompt-content-input"
                rows={7}
                value={draftContent}
                onChange={(e) => setDraftContent(e.target.value)}
                placeholder={t.prompts.contentPlaceholder}
                className="w-full rounded-lg border border-slate-200 bg-slate-50/50 p-3 font-mono text-xs leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-[#0F2744] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:focus:bg-slate-950"
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <p className="mb-2 text-[11px] font-medium text-slate-600 dark:text-slate-400">
                  {t.prompts.fixedCasesField}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {EVAL_CASE_IDS.map((caseId) => {
                    const active = draftFixed.includes(caseId);
                    return (
                      <button
                        key={`sel-fixed-${caseId}`}
                        type="button"
                        onClick={() =>
                          toggleCase(draftFixed, setDraftFixed, caseId)
                        }
                        dir="ltr"
                        aria-pressed={active}
                        className={`rounded-md border px-2.5 py-1 font-mono text-[11px] font-medium transition-colors ${
                          active
                            ? "border-emerald-300 bg-emerald-50 text-[#15803D] dark:border-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                            : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400 dark:hover:bg-slate-800"
                        }`}
                      >
                        {caseId}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <p className="mb-2 text-[11px] font-medium text-slate-600 dark:text-slate-400">
                  {t.prompts.brokeCasesField}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {EVAL_CASE_IDS.map((caseId) => {
                    const active = draftBroke.includes(caseId);
                    return (
                      <button
                        key={`sel-broke-${caseId}`}
                        type="button"
                        onClick={() =>
                          toggleCase(draftBroke, setDraftBroke, caseId)
                        }
                        dir="ltr"
                        aria-pressed={active}
                        className={`rounded-md border px-2.5 py-1 font-mono text-[11px] font-medium transition-colors ${
                          active
                            ? "border-rose-300 bg-rose-50 text-[#B91C1C] dark:border-rose-700 dark:bg-rose-950/60 dark:text-rose-300"
                            : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400 dark:hover:bg-slate-800"
                        }`}
                      >
                        {caseId}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {editorMessage && (
              <p
                className={`text-xs ${
                  editorMessage.kind === "success"
                    ? "text-[#15803D] dark:text-emerald-400"
                    : "text-[#B91C1C] dark:text-rose-400"
                }`}
              >
                {editorMessage.text}
              </p>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3 dark:border-slate-800">
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={setActiveOnSave}
                  onChange={(e) => setSetActiveOnSave(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 accent-[#0F2744]"
                />
                <span>{t.prompts.setActiveCheckbox}</span>
              </label>

              <button
                type="submit"
                disabled={saving || Boolean(error)}
                className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#0F2744] px-4 text-xs font-medium text-white transition-colors hover:bg-[#183861] disabled:cursor-not-allowed disabled:opacity-45 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white"
              >
                {saving ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Save className="h-3.5 w-3.5" />
                )}
                <span>
                  {saving ? t.prompts.savingVersion : t.prompts.saveNewVersion}
                </span>
              </button>
            </div>
          </form>
        </section>
      </div>

      {/* 4 Required Eval Cases Section */}
      <section className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5 dark:border-slate-800 dark:bg-[#111827]">
        <div className="flex flex-col gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              {t.prompts.evalSectionTitle}
            </h3>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              {t.prompts.evalSectionSubtitle}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExportAll}
              disabled={!latestEval || latestEval.cases.length === 0}
              className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              {copiedAll ? (
                <Check className="h-3.5 w-3.5 text-[#15803D]" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              <span>
                {copiedAll
                  ? t.prompts.exportedAllTraces
                  : t.prompts.exportAllTraces}
              </span>
            </button>

            <button
              type="button"
              onClick={() => onRunEval(activePromptVersion || undefined)}
              disabled={runningEval || Boolean(error)}
              className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#0F2744] px-4 text-xs font-medium text-white transition-colors hover:bg-[#183861] disabled:cursor-not-allowed disabled:opacity-45 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white"
            >
              {runningEval ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Play className="h-3.5 w-3.5 fill-current" />
              )}
              <span>
                {runningEval ? t.prompts.runningEval : t.prompts.runAllEval}
              </span>
            </button>
          </div>
        </div>

        {/* Summary strip when real eval result exists */}
        {latestEval && (
          <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2 rounded-lg border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-xs dark:border-slate-800 dark:bg-slate-900/50">
            <span
              dir="ltr"
              className="font-mono font-semibold text-slate-900 dark:text-slate-100"
            >
              {latestEval.prompt_version}
            </span>
            <span className="text-slate-600 dark:text-slate-300">
              {t.prompts.evalSummaryPassed}:{" "}
              <strong
                dir="ltr"
                className="font-mono text-slate-900 dark:text-slate-100"
              >
                {latestEval.summary.passed}/{latestEval.summary.total}
              </strong>
            </span>
            <span className="text-slate-600 dark:text-slate-300">
              {t.prompts.evalSummaryAvgLatency}:{" "}
              <strong
                dir="ltr"
                className="font-mono text-slate-900 dark:text-slate-100"
              >
                {formatDurationMs(latestEval.summary.avg_duration_ms)}
              </strong>
            </span>
            <span
              dir="ltr"
              className="font-mono text-[11px] text-slate-400 dark:text-slate-500"
            >
              {formatTimestampLtr(latestEval.created_at)}
            </span>
          </div>
        )}

        {/* 2x2 Grid of the 4 Required Eval Cases */}
        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
          {EVAL_CASE_IDS.map((caseId) => {
            const meta = t.evalCases[caseId];
            const trace = caseTraceMap.get(caseId);
            const hasResult = Boolean(trace);
            const passed = trace?.eval_passed === true;

            return (
              <article
                key={caseId}
                className="flex flex-col justify-between rounded-xl border border-slate-200 bg-slate-50/35 p-4 dark:border-slate-800 dark:bg-slate-900/30"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h4
                        dir="ltr"
                        className="font-mono text-xs font-semibold text-slate-900 dark:text-slate-100"
                      >
                        {meta.title}
                      </h4>
                      <p className="mt-1 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
                        {meta.description}
                      </p>
                    </div>

                    {hasResult && (
                      <span
                        dir="ltr"
                        className={`shrink-0 rounded-md px-2 py-0.5 font-mono text-[10px] font-semibold ${
                          passed
                            ? "bg-emerald-50 text-[#15803D] dark:bg-emerald-950/50 dark:text-emerald-300"
                            : "bg-rose-50 text-[#B91C1C] dark:bg-rose-950/50 dark:text-rose-300"
                        }`}
                      >
                        {passed ? t.prompts.passBadge : t.prompts.failBadge}
                      </span>
                    )}
                  </div>

                  {!trace ? (
                    <div className="mt-4 rounded-lg border border-dashed border-slate-200 bg-white/70 px-3 py-5 text-center text-[11px] text-slate-400 dark:border-slate-800 dark:bg-slate-950/30 dark:text-slate-500">
                      {t.prompts.noEvalTitle}
                    </div>
                  ) : (
                    <div className="mt-3.5 space-y-2.5 border-t border-slate-200/70 pt-3 text-xs dark:border-slate-800">
                      <div className="flex items-center justify-between gap-2">
                        <span
                          dir="ltr"
                          className="font-mono text-[11px] font-medium text-slate-800 dark:text-slate-200"
                        >
                          {trace.number}
                        </span>
                        <span
                          dir="ltr"
                          className={`font-mono text-[10px] font-semibold ${
                            trace.gate_result.passed
                              ? "text-[#15803D] dark:text-emerald-400"
                              : "text-[#B91C1C] dark:text-rose-400"
                          }`}
                        >
                          {t.prompts.safetyStatus}:{" "}
                          {trace.gate_result.passed ? "PASS" : "BLOCKED"}
                        </span>
                      </div>

                      {/* Concise transcript preview */}
                      {trace.transcript.length > 0 && (
                        <div className="rounded-lg border border-slate-200/80 bg-white p-2.5 text-[11px] leading-relaxed text-slate-600 dark:border-slate-800 dark:bg-[#111827] dark:text-slate-300">
                          {trace.transcript.slice(0, 2).map((turn, i) => (
                            <p key={i} className="line-clamp-1">
                              <strong className="font-medium text-slate-800 dark:text-slate-100">
                                {turn.role === "agent"
                                  ? t.studio.roleAgent
                                  : t.studio.roleUser}
                                :
                              </strong>{" "}
                              {turn.text}
                            </p>
                          ))}
                        </div>
                      )}

                      <div className="grid grid-cols-2 gap-2 text-[11px]">
                        <div>
                          <span className="text-slate-500 dark:text-slate-400">
                            {t.prompts.intentSummary}:{" "}
                          </span>
                          <span
                            dir="ltr"
                            className="font-mono font-medium text-slate-900 dark:text-slate-100"
                          >
                            {trace.intent?.intent ?? "—"}
                            {trace.intent?.make ? ` · ${trace.intent.make}` : ""}
                          </span>
                        </div>
                        <div>
                          <span className="text-slate-500 dark:text-slate-400">
                            {t.prompts.dbResult}:{" "}
                          </span>
                          <span className="font-medium text-slate-900 dark:text-slate-100">
                            {trace.db_result.written
                              ? t.inspector.dbWritten
                              : t.inspector.dbNotWritten}
                          </span>
                        </div>
                      </div>

                      {!passed && trace.failure_reason && (
                        <p className="rounded-md border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-[11px] text-[#B91C1C] dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300">
                          <strong className="font-semibold">
                            {t.prompts.failureReasonLabel}:{" "}
                          </strong>
                          {trace.failure_reason}
                        </p>
                      )}
                    </div>
                  )}
                </div>

                {trace && (
                  <div className="mt-4 flex items-center gap-2 border-t border-slate-200/70 pt-3 dark:border-slate-800">
                    <button
                      type="button"
                      onClick={() => onInspectTrace(trace)}
                      className="inline-flex h-8 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-2.5 text-[11px] font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                    >
                      <FileSearch className="h-3.5 w-3.5" />
                      <span>{t.prompts.inspectFullTrace}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleCopySingleTrace(trace)}
                      className="inline-flex h-8 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-2.5 text-[11px] font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                    >
                      {copiedCaseId === trace.call_id ? (
                        <Check className="h-3.5 w-3.5 text-[#15803D]" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                      <span>{t.prompts.copyOfficialTrace}</span>
                    </button>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      </section>

      {/* Regression Matrix & Auto-Chart (strictly real history only) */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Matrix */}
        <section className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5 lg:col-span-5 dark:border-slate-800 dark:bg-[#111827]">
          <h3 className="mb-3 text-sm font-semibold text-slate-900 dark:text-slate-100">
            {t.prompts.matrixTitle}
          </h3>

          {evalHistory.length === 0 ? (
            <div className="flex min-h-[210px] flex-col items-center justify-center rounded-lg border border-dashed border-slate-200 px-4 text-center dark:border-slate-800">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {t.prompts.chartEmpty}
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800 dark:text-slate-400">
                    <th className="py-2 text-start font-medium">
                      {t.prompts.caseVersionColumn}
                    </th>
                    {EVAL_CASE_IDS.map((caseId) => (
                      <th
                        key={caseId}
                        dir="ltr"
                        className="px-1.5 py-2 text-center font-mono text-[10px] font-medium"
                      >
                        {caseId}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                  {evalHistory.map((row) => (
                    <tr key={row.prompt_version}>
                      <td
                        dir="ltr"
                        className="py-2.5 font-mono font-medium text-slate-900 dark:text-slate-100"
                      >
                        {row.prompt_version}
                      </td>
                      {EVAL_CASE_IDS.map((caseId) => {
                        const ok = row.case_results?.[caseId];
                        return (
                          <td key={caseId} className="px-1.5 py-2.5 text-center">
                            {ok === true ? (
                              <CheckCircle2
                                aria-label={`${row.prompt_version} ${caseId} pass`}
                                className="mx-auto h-4 w-4 text-[#15803D] dark:text-emerald-400"
                              />
                            ) : ok === false ? (
                              <XCircle
                                aria-label={`${row.prompt_version} ${caseId} fail`}
                                className="mx-auto h-4 w-4 text-[#B91C1C] dark:text-rose-400"
                              />
                            ) : (
                              <span className="text-slate-300 dark:text-slate-600">
                                —
                              </span>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Recharts BarChart */}
        <section className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5 lg:col-span-7 dark:border-slate-800 dark:bg-[#111827]">
          <div className="mb-3">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              {t.prompts.chartTitle}
            </h3>
            <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
              {t.prompts.chartSubtitle}
            </p>
          </div>

          {chartData.length === 0 ? (
            <div className="flex min-h-[210px] flex-col items-center justify-center rounded-lg border border-dashed border-slate-200 px-4 text-center dark:border-slate-800">
              <BarChart3 className="mb-2 h-5 w-5 text-slate-400 dark:text-slate-500" />
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {t.prompts.chartEmpty}
              </p>
            </div>
          ) : (
            <div dir="ltr" className="h-[240px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={chartData}
                  margin={{ top: 8, right: 12, left: -12, bottom: 4 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
                  <XAxis
                    dataKey="prompt_version"
                    tick={{ fill: axisTickColor, fontSize: 11 }}
                  />
                  <YAxis
                    yAxisId="left"
                    allowDecimals={false}
                    tick={{ fill: axisTickColor, fontSize: 11 }}
                  />
                  <YAxis
                    yAxisId="right"
                    orientation="right"
                    tick={{ fill: axisTickColor, fontSize: 11 }}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: isDark ? "#0F172A" : "#FFFFFF",
                      borderColor: isDark ? "#334155" : "#E2E8F0",
                      borderRadius: "8px",
                      fontSize: "12px",
                      color: isDark ? "#F1F5F9" : "#0F172A",
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: "11px" }} />
                  <Bar
                    yAxisId="left"
                    dataKey="passed"
                    name={t.prompts.chartPassed}
                    fill="#15803D"
                    radius={[4, 4, 0, 0]}
                  />
                  <Bar
                    yAxisId="left"
                    dataKey="failed"
                    name={t.prompts.chartFailed}
                    fill="#B91C1C"
                    radius={[4, 4, 0, 0]}
                  />
                  <Bar
                    yAxisId="right"
                    dataKey="avg_duration_ms"
                    name={t.prompts.chartAvgLatency}
                    fill="#2563EB"
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
