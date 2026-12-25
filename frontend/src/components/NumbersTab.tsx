import { useState } from "react";
import {
  AlertCircle,
  CalendarClock,
  Info,
  Loader2,
  Play,
  Plus,
  RefreshCw,
} from "lucide-react";
import type { Translations } from "../i18n";
import type {
  DailyJobRunResponse,
  PhoneFlag,
  PhoneNumberRow,
  SchedulerStatus,
} from "../types";
import { computeNumberStats, formatTimestampLtr } from "../utils/stateHelpers";

interface NumbersTabProps {
  t: Translations;
  numbers: PhoneNumberRow[];
  scheduler: SchedulerStatus | null;
  loading: boolean;
  error: string | null;
  lastRunResult: DailyJobRunResponse | null;
  runningJob: boolean;
  onRefresh: () => Promise<void>;
  onAddNumber: (number: string, flag: PhoneFlag) => Promise<void>;
  onUpdateFlag: (id: number, flag: PhoneFlag) => Promise<void>;
  onRunDailyJob: () => Promise<void>;
}

const FLAG_STYLES: Record<PhoneFlag, string> = {
  eligible:
    "border-emerald-200 bg-emerald-50/70 text-[#15803D] dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300",
  answered:
    "border-blue-200 bg-blue-50/70 text-[#2563EB] dark:border-blue-900/60 dark:bg-blue-950/40 dark:text-blue-300",
  "opt-out":
    "border-amber-200 bg-amber-50/70 text-[#B45309] dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300",
};

export function NumbersTab({
  t,
  numbers,
  scheduler,
  loading,
  error,
  lastRunResult,
  runningJob,
  onRefresh,
  onAddNumber,
  onUpdateFlag,
  onRunDailyJob,
}: NumbersTabProps) {
  const [newNumber, setNewNumber] = useState("");
  const [newFlag, setNewFlag] = useState<PhoneFlag>("eligible");
  const [adding, setAdding] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [updatingId, setUpdatingId] = useState<number | null>(null);

  const stats = computeNumberStats(numbers);

  async function handleAddSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    const trimmed = newNumber.trim();
    if (trimmed.length < 4) {
      setFormError(t.numbers.invalidPhone);
      return;
    }

    setAdding(true);
    try {
      await onAddNumber(trimmed, newFlag);
      setNewNumber("");
      setNewFlag("eligible");
    } catch (err) {
      setFormError(err instanceof Error ? err.message : t.app.requestFailed);
    } finally {
      setAdding(false);
    }
  }

  async function handleFlagChange(id: number, flag: PhoneFlag) {
    setUpdatingId(id);
    try {
      await onUpdateFlag(id, flag);
    } finally {
      setUpdatingId(null);
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 pb-8">
      {/* Section Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            {t.numbers.title}
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            {t.numbers.subtitle}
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

      {/* Stat Tiles */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#111827]">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {t.numbers.statTotal}
          </p>
          <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-slate-900 dark:text-slate-100">
            {stats.total}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#111827]">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {t.numbers.statEligible}
          </p>
          <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-[#15803D] dark:text-emerald-400">
            {stats.eligible}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#111827]">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {t.numbers.statAnswered}
          </p>
          <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-[#2563EB] dark:text-blue-400">
            {stats.answered}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#111827]">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {t.numbers.statOptOut}
          </p>
          <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-[#B45309] dark:text-amber-400">
            {stats.optOut}
          </p>
        </div>
      </div>

      {/* Scheduler Status Bar */}
      <section className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5 dark:border-slate-800 dark:bg-[#111827]">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-6">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-[#0F2744] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
                <CalendarClock className="h-4 w-4" />
              </div>
              <div>
                <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                  {t.numbers.schedulerTitle}
                </p>
                <p className="text-[11px] font-medium">
                  {scheduler ? (
                    <span
                      dir="ltr"
                      className={`font-mono ${
                        scheduler.running
                          ? "text-[#15803D] dark:text-emerald-400"
                          : "text-[#B45309] dark:text-amber-400"
                      }`}
                    >
                      {scheduler.running
                        ? t.numbers.schedulerRunning
                        : t.numbers.schedulerStopped}
                    </span>
                  ) : (
                    <span className="text-slate-400">—</span>
                  )}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-4 border-t border-slate-100 pt-3 text-xs sm:border-t-0 sm:pt-0 dark:border-slate-800">
              <div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {t.numbers.dailyHour}
                </p>
                <p
                  dir="ltr"
                  className="mt-0.5 font-mono text-xs font-medium text-slate-900 dark:text-slate-100"
                >
                  {scheduler?.daily_hour !== undefined &&
                  scheduler?.daily_hour !== null
                    ? String(scheduler.daily_hour)
                    : "—"}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {t.numbers.lastRun}
                </p>
                <p
                  dir="ltr"
                  className="mt-0.5 font-mono text-xs font-medium text-slate-900 dark:text-slate-100"
                >
                  {scheduler?.last_run_at
                    ? formatTimestampLtr(scheduler.last_run_at)
                    : t.numbers.never}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {t.numbers.nextRun}
                </p>
                <p
                  dir="ltr"
                  className="mt-0.5 font-mono text-xs font-medium text-slate-900 dark:text-slate-100"
                >
                  {scheduler?.next_run_at
                    ? formatTimestampLtr(scheduler.next_run_at)
                    : "—"}
                </p>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onRunDailyJob}
            disabled={runningJob || Boolean(error)}
            className="inline-flex h-10 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-[#0F2744] px-4 text-xs font-medium text-white transition-colors hover:bg-[#183861] disabled:cursor-not-allowed disabled:opacity-45 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white"
          >
            {runningJob ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Play className="h-3.5 w-3.5 fill-current" />
            )}
            <span>
              {runningJob ? t.numbers.runningJob : t.numbers.runNow}
            </span>
          </button>
        </div>

        {/* Manual run summary banner */}
        {lastRunResult && (
          <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-900/50">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-3">
                <span className="font-semibold text-slate-900 dark:text-slate-100">
                  {t.numbers.runSummaryTitle}
                </span>
                <span
                  dir="ltr"
                  className="font-mono text-[11px] text-slate-500 dark:text-slate-400"
                >
                  {t.numbers.runId}: {lastRunResult.run_id}
                </span>
              </div>
              <div className="flex items-center gap-3 font-mono text-xs tabular-nums">
                <span className="text-[#15803D] dark:text-emerald-400">
                  {t.numbers.calledCount}: {lastRunResult.called_count}
                </span>
                <span className="text-slate-600 dark:text-slate-300">
                  {t.numbers.skippedCount}: {lastRunResult.skipped_count}
                </span>
              </div>
            </div>

            {lastRunResult.results.length > 0 && (
              <div className="mt-3 grid grid-cols-1 gap-1.5 sm:grid-cols-2 lg:grid-cols-3">
                {lastRunResult.results.map((item, idx) => (
                  <div
                    key={`${item.number}-${idx}`}
                    className="flex items-center justify-between gap-2 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] dark:border-slate-800 dark:bg-[#111827]"
                  >
                    <span
                      dir="ltr"
                      className="font-mono font-medium text-slate-800 dark:text-slate-200"
                    >
                      {item.number}
                    </span>
                    <span className="truncate text-slate-500 dark:text-slate-400">
                      {item.outcome || item.action || item.status || item.reason || "—"}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </section>

      {/* Error / Offline State */}
      {error && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-3 text-xs text-[#B45309] dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-300">
          <div className="flex items-start gap-2.5">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <div>
              <p className="font-semibold">{t.numbers.offlineTitle}</p>
              <p className="mt-0.5 opacity-90">{t.numbers.offlineBody}</p>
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

      {/* Add Number Form + Data Table */}
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#111827]">
        <div className="border-b border-slate-200 p-4 dark:border-slate-800">
          <form
            onSubmit={handleAddSubmit}
            className="flex flex-col gap-3 sm:flex-row sm:items-end"
          >
            <div className="flex-1">
              <label
                htmlFor="add-phone-number"
                className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                {t.numbers.addTitle}
              </label>
              <input
                id="add-phone-number"
                type="text"
                dir="ltr"
                value={newNumber}
                onChange={(e) => setNewNumber(e.target.value)}
                placeholder={t.numbers.phonePlaceholder}
                className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 font-mono text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#0F2744] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:placeholder:text-slate-500"
              />
            </div>

            <div className="w-full sm:w-44">
              <label
                htmlFor="add-phone-flag"
                className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                {t.numbers.flagLabel}
              </label>
              <select
                id="add-phone-flag"
                value={newFlag}
                onChange={(e) => setNewFlag(e.target.value as PhoneFlag)}
                className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:border-[#0F2744] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              >
                <option value="eligible">{t.flags.eligible}</option>
                <option value="answered">{t.flags.answered}</option>
                <option value="opt-out">{t.flags["opt-out"]}</option>
              </select>
            </div>

            <button
              type="submit"
              disabled={adding || Boolean(error)}
              className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-[#0F2744] px-4 text-xs font-medium text-white transition-colors hover:bg-[#183861] disabled:cursor-not-allowed disabled:opacity-45 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white"
            >
              {adding ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Plus className="h-3.5 w-3.5" />
              )}
              <span>{adding ? t.numbers.adding : t.numbers.addButton}</span>
            </button>
          </form>

          {formError && (
            <p className="mt-2 text-xs text-[#B91C1C] dark:text-rose-400">
              {formError}
            </p>
          )}
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-start text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-slate-500 dark:border-slate-800 dark:bg-slate-900/50 dark:text-slate-400">
                <th className="px-4 py-3 text-start font-medium">
                  {t.numbers.tableId}
                </th>
                <th className="px-4 py-3 text-start font-medium">
                  {t.numbers.tableNumber}
                </th>
                <th className="px-4 py-3 text-start font-medium">
                  {t.numbers.tableFlag}
                </th>
                <th className="px-4 py-3 text-start font-medium">
                  {t.numbers.tableLastCalled}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
              {loading && numbers.length === 0 ? (
                <tr>
                  <td
                    colSpan={4}
                    className="px-4 py-10 text-center text-slate-500 dark:text-slate-400"
                  >
                    <Loader2 className="mx-auto mb-2 h-4 w-4 animate-spin" />
                    {t.app.loading}
                  </td>
                </tr>
              ) : numbers.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-4 py-12 text-center">
                    <p className="text-xs font-medium text-slate-700 dark:text-slate-300">
                      {t.numbers.emptyTitle}
                    </p>
                    <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                      {t.numbers.emptyBody}
                    </p>
                  </td>
                </tr>
              ) : (
                numbers.map((row) => (
                  <tr
                    key={row.id}
                    className="transition-colors hover:bg-slate-50/70 dark:hover:bg-slate-800/30"
                  >
                    <td
                      dir="ltr"
                      className="px-4 py-3 font-mono text-slate-500 tabular-nums dark:text-slate-400"
                    >
                      {row.id}
                    </td>
                    <td
                      dir="ltr"
                      className="px-4 py-3 font-mono font-medium text-slate-900 dark:text-slate-100"
                    >
                      {row.number}
                    </td>
                    <td className="px-4 py-3">
                      <select
                        aria-label={`${row.number} ${t.numbers.tableFlag}`}
                        value={row.flag}
                        disabled={updatingId === row.id}
                        onChange={(e) =>
                          handleFlagChange(row.id, e.target.value as PhoneFlag)
                        }
                        className={`h-8 rounded-md border px-2.5 text-xs font-medium transition-colors focus:outline-none disabled:opacity-50 ${FLAG_STYLES[row.flag]}`}
                      >
                        <option value="eligible">{t.flags.eligible}</option>
                        <option value="answered">{t.flags.answered}</option>
                        <option value="opt-out">{t.flags["opt-out"]}</option>
                      </select>
                    </td>
                    <td
                      dir="ltr"
                      className="px-4 py-3 font-mono text-slate-500 tabular-nums dark:text-slate-400"
                    >
                      {row.last_called_at
                        ? formatTimestampLtr(row.last_called_at)
                        : "—"}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Visual Reminder Note */}
        <div className="flex items-center gap-2 border-t border-slate-100 bg-slate-50/50 px-4 py-2.5 text-[11px] text-slate-500 dark:border-slate-800 dark:bg-slate-900/30 dark:text-slate-400">
          <Info className="h-3.5 w-3.5 shrink-0 text-slate-400" />
          <span>{t.numbers.reminderNote}</span>
        </div>
      </section>
    </div>
  );
}
