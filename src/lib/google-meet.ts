import "server-only";

/**
 * The only file that talks to Google. A meeting gets a Google Calendar event on the union's own Google account,
 * and Google adds a Meet link to that event. We use the plain REST API (no SDK) with one long-lived refresh
 * token of that account:
 *   GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, GOOGLE_REFRESH_TOKEN
 */
export const googleMeetConfigured = () => Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET && process.env.GOOGLE_REFRESH_TOKEN);

const EVENTS = "https://www.googleapis.com/calendar/v3/calendars/primary/events";

let cached: { token: string; expires: number } | null = null;

async function accessToken() {
  if (cached && cached.expires > Date.now() + 60_000) return cached.token;
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: process.env.GOOGLE_CLIENT_ID ?? "",
      client_secret: process.env.GOOGLE_CLIENT_SECRET ?? "",
      refresh_token: process.env.GOOGLE_REFRESH_TOKEN ?? "",
      grant_type: "refresh_token",
    }),
    cache: "no-store",
  });
  const data = (await res.json().catch(() => ({}))) as { access_token?: string; expires_in?: number; error?: string };
  if (!res.ok || !data.access_token) throw new Error(`Google sign-in failed: ${data.error ?? res.status}`);
  cached = { token: data.access_token, expires: Date.now() + (data.expires_in ?? 3600) * 1000 };
  return cached.token;
}

type EventInput = { title: string; description: string | null; startsAt: Date; endsAt: Date };

const body = (e: EventInput) => ({
  summary: e.title,
  description: e.description ?? undefined,
  start: { dateTime: e.startsAt.toISOString(), timeZone: "Asia/Kolkata" },
  end: { dateTime: e.endsAt.toISOString(), timeZone: "Asia/Kolkata" },
});

async function call(url: string, init: RequestInit) {
  const res = await fetch(url, { ...init, headers: { Authorization: `Bearer ${await accessToken()}`, "Content-Type": "application/json" }, cache: "no-store" });
  return res;
}

/** Makes the calendar event and returns its Meet link. `key` keeps a retry from making a second event. */
export async function createMeet(e: EventInput, key: string) {
  const res = await call(`${EVENTS}?conferenceDataVersion=1`, {
    method: "POST",
    body: JSON.stringify({ ...body(e), conferenceData: { createRequest: { requestId: key, conferenceSolutionKey: { type: "hangoutsMeet" } } } }),
  });
  const data = (await res.json().catch(() => ({}))) as { id?: string; hangoutLink?: string; error?: { message?: string } };
  if (!res.ok || !data.id || !data.hangoutLink) throw new Error(`Google Calendar: ${data.error?.message ?? res.status}`);
  return { eventId: data.id, meetLink: data.hangoutLink };
}

/** Moves or renames an existing event. The Meet link stays the same. */
export async function updateMeet(eventId: string, e: EventInput) {
  const res = await call(`${EVENTS}/${encodeURIComponent(eventId)}`, { method: "PATCH", body: JSON.stringify(body(e)) });
  if (!res.ok) throw new Error(`Google Calendar: update failed (${res.status})`);
}

/** Removes the event (and so the link). An event that is already gone counts as removed. */
export async function deleteMeet(eventId: string) {
  const res = await call(`${EVENTS}/${encodeURIComponent(eventId)}`, { method: "DELETE" });
  if (!res.ok && res.status !== 404 && res.status !== 410) throw new Error(`Google Calendar: delete failed (${res.status})`);
}
