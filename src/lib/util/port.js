/**
 * Port parsing for the preview server.
 *
 * The rule is deliberately forgiving: an unusable value never aborts the
 * run, it falls back to the default and says so, because the preview server
 * is a convenience and a wrong `-p` should not stop someone from working.
 *
 * `0` is special: it means "let the OS pick a free port" and is passed
 * through untouched.
 */

export const DEFAULT_PORT = 4242;
const MIN_PRIVILEGED = 1024;
const MAX_PORT = 65535;

/**
 * @param {string|undefined} raw - value of `-p/--port`, as given on the CLI
 * @returns {{port: number, notice: string|null}}
 *   `port` to try first, and a human-readable notice when the request could
 *   not be honoured (null when it was).
 */
export function parsePort(raw) {
  if (raw === undefined || raw === null || raw === "") {
    return { port: DEFAULT_PORT, notice: null };
  }

  const value = Number(String(raw).trim());

  if (!Number.isFinite(value) || !Number.isInteger(value)) {
    return {
      port: DEFAULT_PORT,
      notice: `Invalid port "${raw}", using ${DEFAULT_PORT}.`,
    };
  }

  // 0 is a valid request: the OS assigns a free port.
  if (value === 0) {
    return { port: 0, notice: null };
  }

  if (value < 0 || value > MAX_PORT) {
    return {
      port: DEFAULT_PORT,
      notice: `Port ${value} is out of range (1-${MAX_PORT}), using ${DEFAULT_PORT}.`,
    };
  }

  if (value < MIN_PRIVILEGED) {
    return {
      port: DEFAULT_PORT,
      notice: `Port ${value} requires administrator rights, using ${DEFAULT_PORT}.`,
    };
  }

  return { port: value, notice: null };
}
