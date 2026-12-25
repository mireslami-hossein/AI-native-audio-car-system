import {
  CheckCircle2,
  Database,
  FileSearch,
  Loader2,
  Mic,
  ShieldCheck,
  Volume2,
  XCircle,
} from "lucide-react";
import type { Translations } from "../i18n";
import type { PipelineStepState } from "../types";

interface PipelineStepperProps {
  t: Translations;
  steps: PipelineStepState[];
}

const STEP_ICONS = {
  eligible: ShieldCheck,
  stt: Mic,
  tts: Volume2,
  extract: FileSearch,
  safety: ShieldCheck,
  db: Database,
};

export function PipelineStepper({ t, steps }: PipelineStepperProps) {
  return (
    <div
      aria-label={t.stepper.title}
      className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-6"
    >
      {steps.map((step, index) => {
        const Icon = STEP_ICONS[step.id];
        const label = t.stepper.steps[step.id];
        const stateText = t.stepper.states[step.status];

        const containerClass =
          step.status === "passed"
            ? "border-emerald-200 bg-emerald-50/50 dark:border-emerald-900/50 dark:bg-emerald-950/25"
            : step.status === "active"
              ? "border-blue-200 bg-blue-50/60 dark:border-blue-900/50 dark:bg-blue-950/30"
              : step.status === "blocked"
                ? "border-rose-200 bg-rose-50/60 dark:border-rose-900/50 dark:bg-rose-950/30"
                : "border-slate-200 bg-slate-50/60 dark:border-slate-800 dark:bg-slate-900/40";

        const iconColor =
          step.status === "passed"
            ? "text-[#15803D] dark:text-emerald-400"
            : step.status === "active"
              ? "text-[#2563EB] dark:text-blue-400"
              : step.status === "blocked"
                ? "text-[#B91C1C] dark:text-rose-400"
                : "text-slate-400 dark:text-slate-500";

        const textColor =
          step.status === "passed"
            ? "text-[#15803D] dark:text-emerald-300"
            : step.status === "active"
              ? "text-[#2563EB] dark:text-blue-300"
              : step.status === "blocked"
                ? "text-[#B91C1C] dark:text-rose-300"
                : "text-slate-500 dark:text-slate-400";

        return (
          <div
            key={step.id}
            className={`flex flex-col items-start gap-1.5 rounded-lg border px-2.5 py-2.5 transition-colors ${containerClass}`}
          >
            <div className="flex w-full items-center justify-between gap-1.5">
              <div className={`shrink-0 ${iconColor}`}>
                {step.status === "active" ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : step.status === "passed" ? (
                  <CheckCircle2 className="h-3.5 w-3.5" />
                ) : step.status === "blocked" ? (
                  <XCircle className="h-3.5 w-3.5" />
                ) : (
                  <Icon className="h-3.5 w-3.5" />
                )}
              </div>
              <span
                dir="ltr"
                className="font-mono text-[10px] text-slate-400 dark:text-slate-500"
              >
                {index + 1}/6
              </span>
            </div>
            <div className="min-w-0 w-full">
              <p className="text-[11px] font-medium leading-tight text-slate-800 dark:text-slate-200">
                {label}
              </p>
              <p className={`mt-0.5 text-[10px] ${textColor}`}>{stateText}</p>
            </div>
          </div>
        );
      })}
    </div>
  );
}
