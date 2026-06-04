/**
 * Lightweight structured logger for Kapruka Genie.
 *
 * Goals:
 *  - Emit a single structured object per log line so handled/unhandled errors
 *    are easy to recognize and diagnose (in dev consoles and in prod log
 *    aggregators that parse JSON).
 *  - No heavy dependencies — just `console` with a consistent shape.
 *  - Safe on both the server (Node.js runtime) and the client (browser).
 *
 * Shape: { level, scope, msg, time, ...context, error?: serialized }
 *
 * Levels are gated by `LOG_LEVEL` (debug|info|warn|error), then `DEBUG`, then
 * `NODE_ENV` (debug outside production, info in production). Use `newErrorId()`
 * to mint a short id that can be returned to clients AND logged, so the same id
 * appears in both places.
 */

export type LogLevel = "debug" | "info" | "warn" | "error";

export type LogContext = Record<string, unknown> & { error?: unknown };

interface LogRecord {
  level: LogLevel;
  scope: string;
  msg: string;
  time: string;
  [key: string]: unknown;
}

const LEVEL_PRIORITY: Record<LogLevel, number> = {
  debug: 10,
  info: 20,
  warn: 30,
  error: 40,
};

function readEnv(name: string): string | undefined {
  try {
    if (typeof process !== "undefined" && process.env) {
      return process.env[name];
    }
  } catch {
    // `process` may be undefined in some browser contexts.
  }
  return undefined;
}

function resolveMinLevel(): LogLevel {
  const explicit = (readEnv("LOG_LEVEL") ?? "").toLowerCase();
  if (
    explicit === "debug" ||
    explicit === "info" ||
    explicit === "warn" ||
    explicit === "error"
  ) {
    return explicit;
  }
  if (readEnv("DEBUG")) {
    return "debug";
  }
  return readEnv("NODE_ENV") === "production" ? "info" : "debug";
}

function shouldLog(level: LogLevel): boolean {
  return LEVEL_PRIORITY[level] >= LEVEL_PRIORITY[resolveMinLevel()];
}

interface SerializedError {
  name?: string;
  message?: string;
  stack?: string;
  cause?: unknown;
  value?: unknown;
}

/**
 * Serialize an unknown thrown value into a plain, log-safe object.
 * Captures name/message/stack and recursively serializes `cause` (depth-capped).
 */
export function serializeError(error: unknown, depth = 0): SerializedError {
  if (error instanceof Error) {
    const serialized: SerializedError = {
      name: error.name,
      message: error.message,
      stack: error.stack,
    };
    if ("cause" in error && error.cause !== undefined && depth < 3) {
      serialized.cause = serializeError(error.cause, depth + 1);
    }
    return serialized;
  }
  if (error && typeof error === "object") {
    try {
      return { value: JSON.parse(JSON.stringify(error)) as unknown };
    } catch {
      return { value: String(error) };
    }
  }
  return { value: error };
}

/** Mint a short, non-cryptographic id to correlate a log line with a response. */
export function newErrorId(): string {
  try {
    if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
      return crypto.randomUUID().slice(0, 8);
    }
  } catch {
    // Fall through to Math.random.
  }
  return Math.random().toString(36).slice(2, 10);
}

function consoleFor(level: LogLevel): (...args: unknown[]) => void {
  switch (level) {
    case "error":
      return console.error;
    case "warn":
      return console.warn;
    case "debug":
      // `console.debug` exists in modern Node + browsers; fall back to log.
      return console.debug ?? console.log;
    default:
      return console.info ?? console.log;
  }
}

function emit(
  level: LogLevel,
  scope: string,
  msg: string,
  context?: LogContext
): void {
  if (!shouldLog(level)) {
    return;
  }

  const { error, ...rest } = context ?? {};
  const record: LogRecord = {
    level,
    scope,
    msg,
    time: new Date().toISOString(),
    ...rest,
  };
  if (error !== undefined) {
    record.error = serializeError(error);
  }

  const write = consoleFor(level);
  try {
    write(JSON.stringify(record));
  } catch {
    // Circular or non-serializable context — fall back to a best-effort log.
    write(`[${level}] ${scope}: ${msg}`, rest);
  }
}

export const logger = {
  debug: (scope: string, msg: string, context?: LogContext) =>
    emit("debug", scope, msg, context),
  info: (scope: string, msg: string, context?: LogContext) =>
    emit("info", scope, msg, context),
  warn: (scope: string, msg: string, context?: LogContext) =>
    emit("warn", scope, msg, context),
  error: (scope: string, msg: string, context?: LogContext) =>
    emit("error", scope, msg, context),
};

/** Truncate a raw string for safe inclusion in logs (avoid dumping payloads). */
export function truncate(value: unknown, max = 280): string {
  const str = typeof value === "string" ? value : String(value ?? "");
  return str.length > max ? `${str.slice(0, max)}…[+${str.length - max}]` : str;
}
