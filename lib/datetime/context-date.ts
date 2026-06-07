/** Sri Lanka timezone — used for delivery dates and "today"/"tomorrow" resolution. */
export const KAPRUKA_TIMEZONE = "Asia/Colombo";

export interface ContextDate {
  /** YYYY-MM-DD in Asia/Colombo */
  iso: string;
  /** Human-readable label, e.g. "Saturday, 7 June 2026" */
  label: string;
  /** IANA timezone name */
  timezone: string;
}

/**
 * Today's calendar date for model context and delivery tooling.
 * Computed on the server at request time (Asia/Colombo).
 */
export function getContextDate(now: Date = new Date()): ContextDate {
  const iso = new Intl.DateTimeFormat("en-CA", {
    timeZone: KAPRUKA_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);

  const label = new Intl.DateTimeFormat("en-LK", {
    timeZone: KAPRUKA_TIMEZONE,
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  }).format(now);

  return { iso, label, timezone: KAPRUKA_TIMEZONE };
}

export function describeContextDate(date: ContextDate): string {
  return [
    `- Today: ${date.label} (${date.iso})`,
    `- Timezone: ${date.timezone}`,
    `- Use this date when the customer says "today", "tomorrow", or "this weekend".`,
    `- Delivery tool dates (delivery_date / delivery.date) must be ${date.iso} or later — never in the past.`,
  ].join("\n");
}
