import "server-only";
import { sql } from "drizzle-orm";
import { getDb } from "@/db";

const rowsOf = <T>(r: unknown) => ((r as { rows?: T[] }).rows ?? r) as T[];

/* Words too common to say anything about a problem (English and Hinglish, plus the words every order carries). */
const STOP = new Set(
  "the and for with from that this have has not but are was were will can how what when why who please sir madam regarding reg railway railways employee employees order orders staff his her our your mera meri mere hai hain nahi nhi kya kab kaise liye aur hua hui raha rahi problem issue help".split(" "),
);

export const words = (text: string) =>
  [...new Set(text.toLowerCase().split(/[^\p{L}\p{M}\p{N}]+/u).filter((w) => w.length >= 3 && !STOP.has(w)))].slice(0, 12);

const hits = (ws: string[], text: string) => {
  const have = new Set(text.toLowerCase().split(/[^\p{L}\p{M}\p{N}]+/u));
  return ws.filter((w) => have.has(w)).length;
};

export type HelpAnswer = { id: number; question: string; answer: string };
export type HelpOrder = { id: number; title: string };
export type HelpMine = { ticket: string; subject: string; status: string };
export type Help = { mine: HelpMine[]; answers: HelpAnswer[]; orders: HelpOrder[] };

/** What might already answer a grievance that is being written: the member's own open ones, the union's answers, related orders. */
export async function findHelp(text: string, hindi: boolean, mobile: string | null): Promise<Help> {
  const ws = words(text);
  if (!ws.length) return { mine: [], answers: [], orders: [] };
  const db = getDb();
  const need = ws.length > 1 ? 2 : 1;

  const faq = rowsOf<{ id: number; qe: string; qh: string | null; ae: string; ah: string | null; keywords: string }>(
    await db.execute(sql`select id, question_en as qe, question_hi as qh, answer_en as ae, answer_hi as ah, keywords from grievance_answers where active`),
  );
  const answers = faq
    // a word from the answer's own keyword list is enough by itself; other words need company
    .map((a) => ({ a, score: hits(ws, a.keywords) * 2 + hits(ws, `${a.qe} ${a.qh ?? ""}`) }))
    .filter((x) => x.score >= need)
    .sort((x, y) => y.score - x.score)
    .slice(0, 3)
    .map(({ a }) => ({ id: a.id, question: (hindi && a.qh) || a.qe, answer: (hindi && a.ah) || a.ae }));

  // the words are letters and digits only (see words), so they are safe inside a pattern
  const score = sql.join(ws.map((w) => sql`(coalesce(title_en, '') || ' ' || coalesce(title_hi, '') ~* ${"\\m" + w})::int`), sql` + `);
  const orders = rowsOf<HelpOrder>(
    await db.execute(sql`
      select id, title from (
        select id, case when ${hindi} then coalesce(nullif(title_hi, ''), title_en) else title_en end as title, published_at, ${score} as score
        from posts where status = 'published') p
      where score >= ${need} order by score desc, published_at desc limit 5`),
  );

  const own = mobile
    ? rowsOf<HelpMine & { details: string }>(
        await db.execute(sql`select ticket, subject, details, status from grievances where mobile = ${mobile} and status in ('open', 'in_progress') order by updated_at desc limit 20`),
      )
    : [];
  const mine = own.filter((g) => hits(ws, `${g.subject} ${g.details}`) >= need).slice(0, 3).map(({ ticket, subject, status }) => ({ ticket, subject, status }));

  return { mine, answers, orders };
}
