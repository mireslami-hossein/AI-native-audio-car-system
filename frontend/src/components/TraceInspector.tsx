import { useState } from "react";
import {
  Check,
  CheckCircle2,
  Copy,
  Database,
  FileText,
  ShieldAlert,
  ShieldCheck,
  X,
  XCircle,
} from "lucide-react";
import type { Translations } from "../i18n";
import type { CallTrace } from "../types";
import { formatOfficialTrace } from "../utils/traceFormatter";

interface TraceInspectorProps {
  t: Translations;
  trace: CallTrace | null;
  openMobile: boolean;
  onCloseMobile: () => void;
}

export function TraceInspector({
  t,
  trace,
  openMobile,
  onCloseMobile,
}: TraceInspectorProps) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    if (!trace) return;
    try {
      await navigator.clipboard.writeText(formatOfficialTrace(trace));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }

  function renderValue(value: string | null | undefined) {
    const trimmed = value?.trim() ?? "";
    if (!trimmed) {
      return (
        <span
          dir="ltr"
          className="font-mono text-xs text-slate-400 dark:text-slate-500"
        >
          {t.inspector.emptyValue}
        </span>
      );
    }
    return (
      <span className="text-xs font-medium text-slate-900 dark:text-slate-100">
        {trimmed}
      </span>
    );
  }

  const innerContent = (
    <div className="flex h-full flex-col bg-white dark:bg-[#111827]">
      <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3.5 dark:border-slate-800">
        <h2 className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
          {t.inspector.title}
        </h2>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label={t.app.close}
          className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-800 xl:hidden dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="flex-1 space-y-4 overflow-y-auto p-4">
        {!trace ? (
          <div className="mt-6 rounded-xl border border-dashed border-slate-200 px-4 py-10 text-center dark:border-slate-800">
            <div className="mx-auto mb-3 flex h-9 w-9 items-center justify-center rounded-lg bg-slate-100 text-slate-400 dark:bg-slate-800 dark:text-slate-500">
              <FileText className="h-4 w-4" />
            </div>
            <p className="text-xs font-medium text-slate-700 dark:text-slate-300">
              {t.inspector.emptyTitle}
            </p>
            <p className="mt-1.5 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
              {t.inspector.emptyBody}
            </p>
          </div>
        ) : (
          <>
            {/* 1. Call Meta */}
            <section className="rounded-xl border border-slate-200 bg-slate-50/50 p-3.5 dark:border-slate-800 dark:bg-slate-900/40">
              <h3 className="mb-2.5 text-xs font-semibold text-slate-800 dark:text-slate-200">
                {t.inspector.metaTitle}
              </h3>
              <dl className="space-y-1.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <dt
                    dir="ltr"
                    className="font-mono text-[11px] text-slate-500 dark:text-slate-400"
                  >
                    {t.inspector.callId}
                  </dt>
                  <dd
                    dir="ltr"
                    className="truncate font-mono text-[11px] font-medium text-slate-900 dark:text-slate-100"
                  >
                    {trace.call_id}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-[11px] text-slate-500 dark:text-slate-400">
                    {t.inspector.number}
                  </dt>
                  <dd
                    dir="ltr"
                    className="font-mono text-[11px] font-medium text-slate-900 dark:text-slate-100"
                  >
                    {trace.number}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt
                    dir="ltr"
                    className="font-mono text-[11px] text-slate-500 dark:text-slate-400"
                  >
                    {t.inspector.promptVersion}
                  </dt>
                  <dd
                    dir="ltr"
                    className="font-mono text-[11px] font-medium text-slate-900 dark:text-slate-100"
                  >
                    {trace.prompt_version}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-[11px] text-slate-500 dark:text-slate-400">
                    {t.inspector.status}
                  </dt>
                  <dd
                    dir="ltr"
                    className={`font-mono text-[11px] font-semibold ${
                      trace.status === "blocked"
                        ? "text-[#B91C1C] dark:text-rose-400"
                        : trace.status === "active"
                          ? "text-[#2563EB] dark:text-blue-400"
                          : "text-[#15803D] dark:text-emerald-400"
                    }`}
                  >
                    {trace.status}
                  </dd>
                </div>
              </dl>
            </section>

            {/* 2. Whole-Conversation Intent */}
            <section className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900/20">
              <h3 className="mb-2.5 text-xs font-semibold text-slate-800 dark:text-slate-200">
                {t.inspector.intentTitle}
              </h3>
              {!trace.intent ? (
                <p
                  dir="ltr"
                  className="font-mono text-xs text-slate-400 dark:text-slate-500"
                >
                  {t.inspector.emptyValue}
                </p>
              ) : (
                <dl className="space-y-2">
                  <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-1.5 dark:border-slate-800/70">
                    <dt
                      dir="ltr"
                      className="font-mono text-[11px] text-slate-500 dark:text-slate-400"
                    >
                      {t.inspector.fieldPhone}
                    </dt>
                    <dd
                      dir="ltr"
                      className="font-mono text-xs font-medium text-slate-900 dark:text-slate-100"
                    >
                      {trace.intent.phone || t.inspector.emptyValue}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-1.5 dark:border-slate-800/70">
                    <dt
                      dir="ltr"
                      className="font-mono text-[11px] text-slate-500 dark:text-slate-400"
                    >
                      {t.inspector.fieldIntent}
                    </dt>
                    <dd className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                      <span dir="ltr" className="font-mono">
                        {trace.intent.intent}
                      </span>
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-1.5 dark:border-slate-800/70">
                    <dt
                      dir="ltr"
                      className="font-mono text-[11px] text-slate-500 dark:text-slate-400"
                    >
                      {t.inspector.fieldMake}
                    </dt>
                    <dd>{renderValue(trace.intent.make)}</dd>
                  </div>
                  <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-1.5 dark:border-slate-800/70">
                    <dt
                      dir="ltr"
                      className="font-mono text-[11px] text-slate-500 dark:text-slate-400"
                    >
                      {t.inspector.fieldBodyOrModel}
                    </dt>
                    <dd>{renderValue(trace.intent.body_type_or_model)}</dd>
                  </div>
                  <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-1.5 dark:border-slate-800/70">
                    <dt
                      dir="ltr"
                      className="font-mono text-[11px] text-slate-500 dark:text-slate-400"
                    >
                      {t.inspector.fieldBudget}
                    </dt>
                    <dd>{renderValue(trace.intent.budget)}</dd>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <dt
                      dir="ltr"
                      className="font-mono text-[11px] text-slate-500 dark:text-slate-400"
                    >
                      {t.inspector.fieldComplete}
                    </dt>
                    <dd
                      className={`text-xs font-semibold ${
                        trace.intent.complete
                          ? "text-[#15803D] dark:text-emerald-400"
                          : "text-[#B45309] dark:text-amber-400"
                      }`}
                    >
                      {trace.intent.complete ? t.inspector.yes : t.inspector.no}
                    </dd>
                  </div>
                </dl>
              )}
            </section>

            {/* 3. Safety Gate Result */}
            <section className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900/20">
              <div className="mb-2 flex items-center justify-between gap-2">
                <h3 className="flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-slate-200">
                  {trace.gate_result.passed ? (
                    <ShieldCheck className="h-3.5 w-3.5 text-[#15803D] dark:text-emerald-400" />
                  ) : (
                    <ShieldAlert className="h-3.5 w-3.5 text-[#B91C1C] dark:text-rose-400" />
                  )}
                  <span>{t.inspector.safetyTitle}</span>
                </h3>
                <span
                  dir="ltr"
                  className={`rounded-md px-2 py-0.5 font-mono text-[10px] font-semibold ${
                    trace.gate_result.passed
                      ? "bg-emerald-50 text-[#15803D] dark:bg-emerald-950/50 dark:text-emerald-300"
                      : "bg-rose-50 text-[#B91C1C] dark:bg-rose-950/50 dark:text-rose-300"
                  }`}
                >
                  {trace.gate_result.passed
                    ? t.inspector.gatePass
                    : t.inspector.gateBlocked}
                </span>
              </div>

              <p className="mb-2.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                {trace.gate_result.reason || t.inspector.emptyValue}
              </p>

              {trace.gate_result.checks.length === 0 ? (
                <p className="text-[11px] text-slate-400 dark:text-slate-500">
                  {t.inspector.noChecks}
                </p>
              ) : (
                <ul className="space-y-1.5 border-t border-slate-100 pt-2.5 dark:border-slate-800">
                  {trace.gate_result.checks.map((check, i) => (
                    <li
                      key={`${check.rule}-${i}`}
                      className="flex items-start gap-2 text-[11px]"
                    >
                      {check.passed ? (
                        <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#15803D] dark:text-emerald-400" />
                      ) : (
                        <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#B91C1C] dark:text-rose-400" />
                      )}
                      <div className="min-w-0">
                        <p className="font-medium text-slate-800 dark:text-slate-200">
                          {check.rule}
                        </p>
                        {check.detail && (
                          <p className="text-[10px] leading-snug text-slate-500 dark:text-slate-400">
                            {check.detail}
                          </p>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            {/* 4. SQLite Database Result */}
            <section className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900/20">
              <div className="mb-2 flex items-center justify-between gap-2">
                <h3 className="flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-slate-200">
                  <Database className="h-3.5 w-3.5 text-slate-500 dark:text-slate-400" />
                  <span>{t.inspector.dbTitle}</span>
                </h3>
                <span
                  className={`rounded-md px-2 py-0.5 text-[10px] font-semibold ${
                    trace.db_result.written
                      ? "bg-emerald-50 text-[#15803D] dark:bg-emerald-950/50 dark:text-emerald-300"
                      : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                  }`}
                >
                  {trace.db_result.written
                    ? t.inspector.dbWritten
                    : t.inspector.dbNotWritten}
                </span>
              </div>

              {trace.db_result.written ? (
                <div className="space-y-2.5">
                  {trace.db_result.table && (
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-slate-500 dark:text-slate-400">
                        {t.inspector.dbTable}
                      </span>
                      <span
                        dir="ltr"
                        className="font-mono font-medium text-slate-900 dark:text-slate-100"
                      >
                        {trace.db_result.table}
                      </span>
                    </div>
                  )}

                  {trace.db_result.sql && (
                    <div>
                      <p
                        dir="ltr"
                        className="mb-1 font-mono text-[10px] text-slate-500 dark:text-slate-400"
                      >
                        {t.inspector.sqlLabel}
                      </p>
                      <pre
                        dir="ltr"
                        className="overflow-x-auto rounded-lg border border-slate-200 bg-slate-50 p-2.5 font-mono text-[11px] leading-relaxed text-slate-800 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                      >
                        {trace.db_result.sql}
                      </pre>
                    </div>
                  )}

                  {trace.db_result.row && (
                    <div>
                      <p className="mb-1 text-[10px] text-slate-500 dark:text-slate-400">
                        {t.inspector.rowLabel}
                      </p>
                      <pre
                        dir="ltr"
                        className="overflow-x-auto rounded-lg border border-slate-200 bg-slate-50 p-2.5 font-mono text-[11px] leading-relaxed text-slate-800 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                      >
                        {JSON.stringify(trace.db_result.row, null, 2)}
                      </pre>
                    </div>
                  )}
                </div>
              ) : (
                <p className="rounded-lg border border-slate-200/80 bg-slate-50 px-3 py-2.5 text-xs leading-relaxed text-slate-600 dark:border-slate-800 dark:bg-slate-900/60 dark:text-slate-300">
                  {trace.db_result.reason || t.inspector.emptyValue}
                </p>
              )}
            </section>
          </>
        )}
      </div>

      {/* Sticky Bottom Copy Button */}
      <div className="border-t border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-[#111827]">
        <button
          type="button"
          onClick={handleCopy}
          disabled={!trace}
          className="inline-flex w-full items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-[#0F2744] px-4 py-2.5 text-xs font-medium text-white transition-colors hover:bg-[#183861] disabled:cursor-not-allowed disabled:opacity-45 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white"
        >
          {copied ? (
            <>
              <Check className="h-3.5 w-3.5" />
              <span>{t.inspector.copiedTrace}</span>
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5" />
              <span>{t.inspector.copyOfficialTrace}</span>
            </>
          )}
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop right panel */}
      <aside className="hidden w-[340px] shrink-0 border-s border-slate-200 xl:block dark:border-slate-800">
        {innerContent}
      </aside>

      {/* Tablet / mobile slide-over drawer */}
      {openMobile && (
        <div className="fixed inset-0 z-40 flex justify-end xl:hidden">
          <button
            type="button"
            aria-label={t.app.close}
            onClick={onCloseMobile}
            className="fixed inset-0 bg-slate-900/35 backdrop-blur-[1px]"
          />
          <aside className="relative z-10 h-full w-[350px] max-w-[92vw] border-s border-slate-200 shadow-xl dark:border-slate-800">
            {innerContent}
          </aside>
        </div>
      )}
    </>
  );
}
