import type { CallTrace, EvalRunResult } from "../types";

function displayField(value: string | null | undefined): string {
  if (value === null || value === undefined) return "(empty)";
  const trimmed = String(value).trim();
  return trimmed.length > 0 ? trimmed : "(empty)";
}

function resolvePassFail(trace: CallTrace): string {
  if (trace.eval_passed === true) return "PASS";
  if (trace.eval_passed === false) return "FAIL";
  if (trace.status === "blocked" || !trace.gate_result.passed) {
    return "BLOCKED";
  }
  if (trace.status === "completed") return "PASS";
  return trace.status.toUpperCase();
}

export function formatOfficialTrace(trace: CallTrace): string {
  const lines: string[] = [];
  const titleSuffix = trace.eval_case ? ` (${trace.eval_case})` : "";

  lines.push(`## Official Call Trace${titleSuffix}`);
  lines.push("");
  lines.push(`- **Call ID:** \`${trace.call_id}\``);
  lines.push(`- **Number:** \`${trace.number}\``);
  lines.push(`- **Prompt Version:** \`${trace.prompt_version}\``);
  lines.push(`- **Status:** \`${trace.status}\``);
  lines.push(`- **Created At:** \`${trace.created_at}\``);
  if (trace.eval_case) {
    lines.push(`- **Eval Case:** \`${trace.eval_case}\``);
  }
  lines.push(`- **Result:** **${resolvePassFail(trace)}**`);
  if (trace.failure_reason) {
    lines.push(`- **Failure Reason:** ${trace.failure_reason}`);
  }

  lines.push("");
  lines.push("### Transcript");
  if (trace.transcript.length === 0) {
    lines.push("(empty)");
  } else {
    trace.transcript.forEach((turn, idx) => {
      const roleLabel = turn.role === "agent" ? "Agent" : "User";
      const breakdownParts: string[] = [];
      if (typeof turn.stt_duration_ms === "number") {
        breakdownParts.push(`stt=${Math.round(turn.stt_duration_ms)}ms`);
      }
      if (typeof turn.llm_duration_ms === "number") {
        breakdownParts.push(`llm=${Math.round(turn.llm_duration_ms)}ms`);
      }
      const totalPart = `${Math.round(turn.total_duration_ms)}ms`;
      const timing =
        breakdownParts.length > 0
          ? `${totalPart} (${breakdownParts.join(", ")})`
          : totalPart;

      lines.push(`${idx + 1}. **${roleLabel}** [${timing}]: ${turn.text}`);
    });
  }

  lines.push("");
  lines.push("### Extracted Intent");
  if (!trace.intent) {
    lines.push("(not extracted)");
  } else {
    lines.push(`- \`phone\`: ${displayField(trace.intent.phone)}`);
    lines.push(`- \`intent\`: ${displayField(trace.intent.intent)}`);
    lines.push(`- \`make\`: ${displayField(trace.intent.make)}`);
    lines.push(
      `- \`body_type_or_model\`: ${displayField(trace.intent.body_type_or_model)}`,
    );
    lines.push(`- \`budget\`: ${displayField(trace.intent.budget)}`);
    lines.push(`- \`complete\`: ${trace.intent.complete ? "yes" : "no"}`);
  }

  lines.push("");
  lines.push("### Safety Gate Result");
  lines.push(
    `- **Decision:** ${trace.gate_result.passed ? "PASS" : "BLOCKED"}`,
  );
  lines.push(`- **Reason:** ${displayField(trace.gate_result.reason)}`);
  if (trace.gate_result.checks.length > 0) {
    lines.push("- **Checks:**");
    for (const check of trace.gate_result.checks) {
      const mark = check.passed ? "[x]" : "[ ]";
      const detail = check.detail ? ` — ${check.detail}` : "";
      lines.push(`  - ${mark} ${check.rule}${detail}`);
    }
  }

  lines.push("");
  lines.push("### SQLite Database Result");
  if (trace.db_result.written) {
    lines.push(`- **Written:** yes`);
    if (trace.db_result.table) {
      lines.push(`- **Table:** \`${trace.db_result.table}\``);
    }
    if (trace.db_result.sql) {
      lines.push("- **SQL:**");
      lines.push("```sql");
      lines.push(trace.db_result.sql);
      lines.push("```");
    }
    if (trace.db_result.row) {
      lines.push("- **Row:**");
      lines.push("```json");
      lines.push(JSON.stringify(trace.db_result.row, null, 2));
      lines.push("```");
    }
  } else {
    lines.push(`- **Written:** no`);
    lines.push(`- **Reason:** ${displayField(trace.db_result.reason)}`);
  }

  return lines.join("\n");
}

export function formatEvalSuiteTraces(evalRun: EvalRunResult): string {
  const header = [
    `# Official Evaluation Traces — Prompt \`${evalRun.prompt_version}\``,
    "",
    `- **Run ID:** \`${evalRun.run_id}\``,
    `- **Created At:** \`${evalRun.created_at}\``,
    `- **Summary:** ${evalRun.summary.passed}/${evalRun.summary.total} passed`,
    `- **Average Duration:** \`${Math.round(evalRun.summary.avg_duration_ms)} ms\``,
    "",
    "---",
    "",
  ].join("\n");

  const body = evalRun.cases.map((trace) => formatOfficialTrace(trace)).join("\n\n---\n\n");
  return `${header}${body}`;
}
