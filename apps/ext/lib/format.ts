const relative = new Intl.RelativeTimeFormat(undefined, { numeric: "auto" });

const STEPS: [Intl.RelativeTimeFormatUnit, number][] = [
  ["second", 60],
  ["minute", 60],
  ["hour", 24],
  ["day", 30],
  ["month", 12],
  ["year", Number.POSITIVE_INFINITY],
];

export type DateBucket = "Today" | "Yesterday" | "Earlier";

const DAY_MS = 24 * 60 * 60 * 1000;

// Local calendar days, not elapsed hours — the label answers "did I save this
// today", which is a wall-clock question.
export function dateBucket(date: Date | string | number): DateBucket {
  const startOfToday = new Date().setHours(0, 0, 0, 0);
  const value = new Date(date).getTime();

  if (value >= startOfToday) return "Today";
  if (value >= startOfToday - DAY_MS) return "Yesterday";
  return "Earlier";
}

export function formatRelativeTime(date: Date | string | number): string {
  const value = new Date(date).getTime();
  if (Number.isNaN(value)) return "";

  let amount = (value - Date.now()) / 1000;
  for (const [unit, span] of STEPS) {
    if (Math.abs(amount) < span) {
      return relative.format(Math.round(amount), unit);
    }
    amount /= span;
  }

  return relative.format(Math.round(amount), "year");
}
