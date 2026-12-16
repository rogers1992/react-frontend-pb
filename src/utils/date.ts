/**
 * Returns the calendar date of an ISO timestamp in the browser's local
 * timezone, formatted as YYYY-MM-DD.
 *
 * The API returns UTC timestamps with a "Z" suffix (see the backend
 * BaseSchema serializer), so slicing the raw string with split("T")[0]
 * yields the UTC day — which can differ from the day shown in the UI.
 * For example, a sale created at 20:07 in America/La_Paz (UTC-4) is
 * stored as "2026-12-10T00:07Z": it displays as 9 Dec but its UTC date
 * prefix is 10 Dec.
 *
 * This helper uses the same basis as toLocaleDateString(), so filtering
 * by a date always matches the date shown to the user.
 *
 * "YYYY-MM-DD" sorts lexicographically in chronological order, so the
 * result can be compared directly with >= and <=.
 */
export function toLocalDateString(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/**
 * Formats a calendar date ("YYYY-MM-DD") for display.
 *
 * Unlike an instant, a calendar date has no timezone: it already is the
 * day the user meant. `new Date("2026-12-10")` would be parsed as UTC
 * midnight and therefore shift to the previous day in any timezone
 * behind UTC, so the parts are formatted directly instead.
 */
export function formatCalendarDate(value: string | null): string {
  if (!value) return "—";
  const [year, month, day] = value.split("-").map(Number);
  if (!year || !month || !day) return value;
  return new Date(year, month - 1, day).toLocaleDateString("es-MX", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}
