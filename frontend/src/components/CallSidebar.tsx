import { Phone, Plus, X } from "lucide-react";
import type { Translations } from "../i18n";
import type { CallTrace } from "../types";
import {
  type CallSidebarBadgeKind,
  deriveSidebarStatus,
  formatShortTime,
} from "../utils/stateHelpers";

interface CallSidebarProps {
  t: Translations;
  calls: CallTrace[];
  selectedCallId: string | null;
  open: boolean;
  onCloseMobile: () => void;
  onSelectCall: (call: CallTrace) => void;
  onNewCall: () => void;
}

const DOT_COLORS: Record<CallSidebarBadgeKind, string> = {
  written: "bg-[#15803D] dark:bg-emerald-400",
  "opt-out": "bg-[#B45309] dark:bg-amber-400",
  blocked: "bg-[#B91C1C] dark:bg-rose-400",
  unclear: "bg-[#2563EB] dark:bg-blue-400",
  active: "bg-[#2563EB] dark:bg-blue-400",
  completed: "bg-slate-400 dark:bg-slate-500",
};

const TEXT_COLORS: Record<CallSidebarBadgeKind, string> = {
  written: "text-[#15803D] dark:text-emerald-400",
  "opt-out": "text-[#B45309] dark:text-amber-400",
  blocked: "text-[#B91C1C] dark:text-rose-400",
  unclear: "text-[#2563EB] dark:text-blue-400",
  active: "text-[#2563EB] dark:text-blue-400",
  completed: "text-slate-500 dark:text-slate-400",
};

export function CallSidebar({
  t,
  calls,
  selectedCallId,
  open,
  onCloseMobile,
  onSelectCall,
  onNewCall,
}: CallSidebarProps) {
  function getStatusLabel(kind: CallSidebarBadgeKind): string {
    switch (kind) {
      case "written":
        return t.sidebar.statusWritten;
      case "opt-out":
        return t.sidebar.statusOptOut;
      case "blocked":
        return t.sidebar.statusBlocked;
      case "unclear":
        return t.sidebar.statusUnclear;
      case "active":
        return t.sidebar.statusActive;
      default:
        return t.sidebar.statusCompleted;
    }
  }

  const content = (
    <div className="flex h-full flex-col bg-white dark:bg-[#111827]">
      <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3.5 dark:border-slate-800">
        <div className="min-w-0">
          <h2 className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
            {t.sidebar.title}
          </h2>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            <span className="tabular-nums">{calls.length}</span>{" "}
            {t.sidebar.callsCount} · {t.sidebar.localSynced}
          </p>
        </div>

        <button
          type="button"
          onClick={onCloseMobile}
          aria-label={t.app.close}
          className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-800 lg:hidden dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="p-3">
        <button
          type="button"
          onClick={onNewCall}
          className="inline-flex w-full items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-[#0F2744] px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-[#183861] dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>{t.sidebar.newCall}</span>
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-2 pb-4">
        {calls.length === 0 ? (
          <div className="mx-2 mt-6 rounded-xl border border-dashed border-slate-200 px-4 py-8 text-center dark:border-slate-800">
            <div className="mx-auto mb-3 flex h-9 w-9 items-center justify-center rounded-lg bg-slate-100 text-slate-400 dark:bg-slate-800 dark:text-slate-500">
              <Phone className="h-4 w-4" />
            </div>
            <p className="text-xs font-medium text-slate-700 dark:text-slate-300">
              {t.sidebar.emptyTitle}
            </p>
            <p className="mt-1 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
              {t.sidebar.emptyBody}
            </p>
          </div>
        ) : (
          <ul className="space-y-1">
            {calls.map((call) => {
              const kind = deriveSidebarStatus(call);
              const isSelected = selectedCallId === call.call_id;
              const intentLabel = call.intent?.intent
                ? t.intents[call.intent.intent]
                : getStatusLabel(kind);

              return (
                <li key={call.call_id}>
                  <button
                    type="button"
                    onClick={() => {
                      onSelectCall(call);
                      onCloseMobile();
                    }}
                    className={`w-full rounded-lg border px-3 py-2.5 text-start transition-colors ${
                      isSelected
                        ? "border-slate-300 bg-slate-100/90 dark:border-slate-700 dark:bg-slate-800/90"
                        : "border-transparent hover:bg-slate-50 dark:hover:bg-slate-800/40"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex min-w-0 items-center gap-2">
                        <span
                          aria-hidden="true"
                          className={`h-2 w-2 shrink-0 rounded-full ${DOT_COLORS[kind]}`}
                        />
                        <span
                          dir="ltr"
                          className="truncate font-mono text-xs font-medium text-slate-900 dark:text-slate-100"
                        >
                          {call.number}
                        </span>
                      </span>
                      <span
                        dir="ltr"
                        className="shrink-0 font-mono text-[10px] text-slate-400 dark:text-slate-500"
                      >
                        {formatShortTime(call.created_at)}
                      </span>
                    </div>

                    <div className="mt-1.5 flex items-center justify-between gap-2 text-[11px]">
                      <span className={`truncate font-medium ${TEXT_COLORS[kind]}`}>
                        {intentLabel}
                      </span>
                      <span
                        dir="ltr"
                        className="shrink-0 font-mono text-[10px] text-slate-500 dark:text-slate-400"
                      >
                        {call.prompt_version}
                      </span>
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop collapsible sidebar */}
      <aside
        className={`hidden shrink-0 border-e border-slate-200 transition-all duration-200 lg:block dark:border-slate-800 ${
          open ? "w-[264px]" : "w-0 overflow-hidden border-e-0"
        }`}
      >
        {open && content}
      </aside>

      {/* Mobile slide-over drawer */}
      {open && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <button
            type="button"
            aria-label={t.app.close}
            onClick={onCloseMobile}
            className="fixed inset-0 bg-slate-900/35 backdrop-blur-[1px]"
          />
          <aside className="relative z-10 h-full w-[280px] max-w-[85vw] border-e border-slate-200 shadow-xl dark:border-slate-800">
            {content}
          </aside>
        </div>
      )}
    </>
  );
}
