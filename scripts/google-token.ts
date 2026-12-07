/**
 * Connects the site to the Google account that will own the meetings. Run once per account:
 *
 *   npx tsx scripts/google-token.ts
 *
 * Needs GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET (an OAuth client of type "Desktop app") in .env.local.
 * It opens Google's sign-in page, writes GOOGLE_REFRESH_TOKEN into .env.local (never printed), then makes a
 * test meeting and removes it again to prove that the account can create Meet links.
 */
import { execFile } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { config } from "dotenv";

const ENV_FILE = path.resolve(__dirname, "..", ".env.local");
const SCOPE = "https://www.googleapis.com/auth/calendar.events";
const EVENTS = "https://www.googleapis.com/calendar/v3/calendars/primary/events";

config({ path: ENV_FILE });

function openBrowser(url: string) {
  const [cmd, args] =
    process.platform === "win32" ? ["rundll32", ["url.dll,FileProtocolHandler", url]] : [process.platform === "darwin" ? "open" : "xdg-open", [url]];
  execFile(cmd as string, args as string[], () => {});
}

/** Waits on a local port for Google to send the sign-in code back. */
function signIn(clientId: string, challenge: string) {
  const state = randomBytes(16).toString("hex");
  return new Promise<{ code: string; redirectUri: string }>((resolve, reject) => {
    let redirectUri = "";
    const server = http.createServer((req, res) => {
      const q = new URL(req.url ?? "/", redirectUri).searchParams;
      if (q.get("state") !== state) {
        res.writeHead(404).end();
        return;
      }
      const code = q.get("code");
      res.writeHead(200, { "Content-Type": "text/plain; charset=utf-8" }).end(code ? "Done. Go back to the terminal." : "Sign-in was not completed. Go back to the terminal.");
      server.close();
      clearTimeout(timer);
      if (code) resolve({ code, redirectUri });
      else reject(new Error(`Google refused: ${q.get("error") ?? "no code"}`));
    });
    const timer = setTimeout(() => {
      server.close();
      reject(new Error("Timed out after 5 minutes. Run the script again."));
    }, 5 * 60_000);
    server.listen(0, "127.0.0.1", () => {
      redirectUri = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
      const url = `https://accounts.google.com/o/oauth2/v2/auth?${new URLSearchParams({
        client_id: clientId,
        redirect_uri: redirectUri,
        response_type: "code",
        scope: SCOPE,
        access_type: "offline",
        prompt: "consent",
        state,
        code_challenge: challenge,
        code_challenge_method: "S256",
      })}`;
      console.log(`\nSign in with the Gmail that will own the meetings. If the browser does not open, paste this link:\n\n${url}\n`);
      openBrowser(url);
    });
  });
}

function saveToken(token: string) {
  const text = fs.readFileSync(ENV_FILE, "utf8");
  const line = `GOOGLE_REFRESH_TOKEN="${token}"`;
  const next = /^GOOGLE_REFRESH_TOKEN=.*$/m.test(text) ? text.replace(/^GOOGLE_REFRESH_TOKEN=.*$/m, () => line) : `${text.replace(/\n?$/, "\n")}${line}\n`;
  fs.writeFileSync(ENV_FILE, next);
}

async function testMeet(accessToken: string) {
  const headers = { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" };
  const start = new Date(Date.now() + 3600_000);
  const res = await fetch(`${EVENTS}?conferenceDataVersion=1`, {
    method: "POST",
    headers,
    body: JSON.stringify({
      summary: "NRMU connection test",
      start: { dateTime: start.toISOString() },
      end: { dateTime: new Date(start.getTime() + 900_000).toISOString() },
      conferenceData: { createRequest: { requestId: `test-${Date.now()}`, conferenceSolutionKey: { type: "hangoutsMeet" } } },
    }),
  });
  const data = (await res.json()) as { id?: string; hangoutLink?: string; error?: { message?: string } };
  if (!res.ok || !data.id) throw new Error(`Test meeting failed: ${data.error?.message ?? res.status}`);
  await fetch(`${EVENTS}/${data.id}`, { method: "DELETE", headers });
  if (!data.hangoutLink) throw new Error("The event was made but Google gave no Meet link.");
}

async function main() {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  if (!clientId || !clientSecret) throw new Error("Put GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in .env.local first.");

  const verifier = randomBytes(48).toString("base64url");
  const { code, redirectUri } = await signIn(clientId, createHash("sha256").update(verifier).digest("base64url"));
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: clientId, client_secret: clientSecret, code, code_verifier: verifier, redirect_uri: redirectUri, grant_type: "authorization_code" }),
  });
  const data = (await res.json()) as { access_token?: string; refresh_token?: string; scope?: string; error?: string };
  if (!res.ok || !data.access_token || !data.refresh_token) throw new Error(`No token from Google: ${data.error ?? res.status}`);
  if (!data.scope?.includes(SCOPE)) throw new Error("Calendar permission was not ticked. Run again and allow it.");
  saveToken(data.refresh_token);
  console.log("Token saved in .env.local.");
  await testMeet(data.access_token);
  console.log("Test passed: this account can create Google Meet links.\n");
}

main().catch((e) => {
  console.error("\nNot connected:", e instanceof Error ? e.message : e, "\n");
  process.exit(1);
});
