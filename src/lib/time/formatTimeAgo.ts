const RELATIVE_TIME_FORMAT = new Intl.RelativeTimeFormat("en", { numeric: "always" });
const SECONDS_PER_MINUTE = 60;
const SECONDS_PER_HOUR = 60 * SECONDS_PER_MINUTE;
const SECONDS_PER_DAY = 24 * SECONDS_PER_HOUR;

/** How long ago something happened, e.g. "5 minutes ago" or "3 days ago". */
export function formatTimeAgo(earlierTime: Date, now: Date): string {
  const secondsAgo = Math.floor((now.getTime() - earlierTime.getTime()) / 1000);
  if (secondsAgo < SECONDS_PER_MINUTE) return "just now";
  if (secondsAgo < SECONDS_PER_HOUR) return RELATIVE_TIME_FORMAT.format(-Math.floor(secondsAgo / SECONDS_PER_MINUTE), "minute");
  if (secondsAgo < SECONDS_PER_DAY) return RELATIVE_TIME_FORMAT.format(-Math.floor(secondsAgo / SECONDS_PER_HOUR), "hour");
  return RELATIVE_TIME_FORMAT.format(-Math.floor(secondsAgo / SECONDS_PER_DAY), "day");
}
