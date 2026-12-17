/** Pure rules for the record of a held meeting, shared by the admin pages and their actions. */

export const MAX_HOURS = 12;

export const SOURCE_LABEL: Record<string, string> = { site: "Start / End buttons", auto: "Automatic (from who joined)", manual: "Typed in by hand" };

/** "1 h 20 min". A meeting shorter than a minute counts as one minute. */
export function duration(start: Date, end: Date) {
  const mins = Math.max(1, Math.round((end.getTime() - start.getTime()) / 60000));
  const h = Math.floor(mins / 60);
  return [h ? `${h} h` : "", mins % 60 ? `${mins % 60} min` : ""].filter(Boolean).join(" ");
}

/** What is wrong with times typed in by hand, or null when they are fine. */
export function timeProblem(start: Date | null, end: Date | null, now = new Date()): "required" | "time" | "long" | "future" | null {
  if (!start || !end) return "required";
  if (end <= start) return "time";
  if (end.getTime() - start.getTime() > MAX_HOURS * 3600 * 1000) return "long";
  if (end.getTime() > now.getTime() + 5 * 60 * 1000) return "future";
  return null;
}
