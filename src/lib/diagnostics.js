// Build diagnostics collected during one generation run.
//
// `error` issues are problems that change the generated result (content was
// lost, a requested task did not run, a component could not be rendered).
// They are collected in every mode and only make the build fail when strict
// mode is on. `warning` issues are informative and never fail the build.
//
// The normal (non-strict) output keeps its existing per-module log messages;
// this module only records them for the final report.

let state = makeState(false);

function makeState(strict) {
  return {
    strict: Boolean(strict),
    issues: [],
    seen: new Set(),
  };
}

export function beginBuild({ strict = false } = {}) {
  state = makeState(strict);
}

function addIssue(severity, code, message, { file, error } = {}) {
  const fileLabel = file || "";
  const key = [severity, code || "", fileLabel, message].join("\u0000");
  if (state.seen.has(key)) return;
  state.seen.add(key);
  state.issues.push({
    severity,
    code: code || "BUILD",
    message,
    file: fileLabel,
    error,
  });
}

export function reportError(code, message, opts = {}) {
  addIssue("error", code, message, opts);
}

export function reportWarning(code, message, opts = {}) {
  addIssue("warning", code, message, opts);
}

export function hasErrorsFor(file) {
  return state.issues.some(
    (issue) => issue.severity === "error" && issue.file === file,
  );
}

export function finishBuild() {
  const errors = state.issues.filter((i) => i.severity === "error");
  const warnings = state.issues.filter((i) => i.severity === "warning");
  return {
    strict: state.strict,
    errors,
    warnings,
    errorCount: errors.length,
    warningCount: warnings.length,
    failed: state.strict && errors.length > 0,
  };
}

export function formatBuildReport(result, { debug = false } = {}) {
  if (!result || result.errorCount === 0) return "";
  const lines = [`Errors: ${result.errorCount}`, ""];
  result.errors.forEach((issue, index) => {
    lines.push(`  ${index + 1}. ${issue.file || "(unknown file)"}`);
    const messageLines = String(issue.message).split("\n");
    lines.push(`     [${issue.code}] ${messageLines[0]}`);
    messageLines.slice(1).forEach((line) => {
      lines.push(`     ${line}`);
    });
    if (debug && issue.error) {
      const text =
        (issue.error && issue.error.stack) || String(issue.error);
      text.split("\n").forEach((line) => {
        lines.push(`     ${line}`);
      });
    }
    lines.push("");
  });
  lines.push("Build failed in strict mode.");
  return lines.join("\n");
}
