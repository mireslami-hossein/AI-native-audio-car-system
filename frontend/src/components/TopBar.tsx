import {
  Languages,
  Moon,
  PanelLeft,
  RefreshCw,
  Sun,
} from "lucide-react";
import type { Translations } from "../i18n";
import type { HealthResponse, Language, ThemeMode } from "../types";

interface TopBarProps {
  t: Translations;
  lang: Language;
  theme: ThemeMode;
  health: HealthResponse | null;
  healthStatus: "checking" | "connected" | "disconnected";
  activePromptVersion: string;
  sidebarOpen: boolean;
  onToggleSidebar: () => void;
  onToggleLang: () => void;
  onToggleTheme: () => void;
  onRetryHealth: () => void;
}

export function TopBar({
  t,
  lang,
  theme,
  health,
  healthStatus,
  activePromptVersion,
  sidebarOpen,
  onToggleSidebar,
  onToggleLang,
  onToggleTheme,
  onRetryHealth,
}: TopBarProps) {
  const isConnected = healthStatus === "connected";
  const isChecking = healthStatus === "checking";

  const statusText = isChecking
    ? t.app.backendChecking
    : isConnected
      ? health?.llm_provider || t.app.backendConnected
      : t.app.backendDisconnected;

  return (
    <header className="sticky top-0 z-30 h-14 border-b border-slate-200 bg-white/95 backdrop-blur-sm dark:border-slate-800 dark:bg-[#111827]/95">
      <div className="flex h-full items-center justify-between gap-4 px-4 sm:px-5">
        {/* Start Zone: Sidebar toggle + Title */}
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={onToggleSidebar}
            aria-label={t.app.toggleSidebar}
            aria-expanded={sidebarOpen}
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <PanelLeft className="h-4 w-4" />
          </button>

          <div className="min-w-0">
            <h1 className="truncate text-sm font-semibold tracking-tight text-slate-900 sm:text-[15px] dark:text-slate-100">
              {t.app.title}
            </h1>
            <p className="hidden truncate text-[11px] text-slate-500 sm:block dark:text-slate-400">
              {t.app.subtitle}
            </p>
          </div>
        </div>

        {/* Center Status Pills (single line) */}
        <div className="hidden items-center gap-2 md:flex">
          <button
            type="button"
            onClick={onRetryHealth}
            title={t.app.retry}
            className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
              isConnected
                ? "border-emerald-200 bg-emerald-50/70 text-[#15803D] hover:bg-emerald-100/70 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300 dark:hover:bg-emerald-950/60"
                : isChecking
                  ? "border-blue-200 bg-blue-50/70 text-[#2563EB] dark:border-blue-900/60 dark:bg-blue-950/40 dark:text-blue-300"
                  : "border-amber-200 bg-amber-50/70 text-[#B45309] hover:bg-amber-100/70 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300 dark:hover:bg-amber-950/60"
            }`}
          >
            <span
              aria-hidden="true"
              className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                isConnected
                  ? "bg-[#15803D] dark:bg-emerald-400"
                  : isChecking
                    ? "bg-[#2563EB] dark:bg-blue-400"
                    : "bg-[#B45309] dark:bg-amber-400"
              }`}
            />
            <span>{statusText}</span>
            {!isConnected && !isChecking && (
              <RefreshCw className="h-3 w-3 opacity-80" />
            )}
          </button>

          <div
            className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs text-slate-600 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-300"
            title={t.app.activePrompt}
          >
            <span className="text-slate-500 dark:text-slate-400">
              {t.app.activePrompt}:
            </span>
            <span dir="ltr" className="font-mono font-medium text-slate-900 dark:text-slate-100">
              {activePromptVersion || "—"}
            </span>
          </div>
        </div>

        {/* End Zone: FA/EN + Theme */}
        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={onToggleLang}
            aria-label={t.app.languageLabel}
            className="inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <Languages className="h-3.5 w-3.5 text-slate-500 dark:text-slate-400" />
            <span dir="ltr" className="font-mono">
              {lang === "fa" ? "EN" : "FA"}
            </span>
          </button>

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === "light" ? t.app.darkMode : t.app.lightMode}
            title={theme === "light" ? t.app.darkMode : t.app.lightMode}
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 transition-colors hover:bg-slate-50 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            {theme === "light" ? (
              <Moon className="h-4 w-4" />
            ) : (
              <Sun className="h-4 w-4" />
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
