import { noEmDash } from "@/lib/text";

/** The hand-made tables of the old committee pages, read as headed lists of rows for the PDF. */
export type TableSection = { heading: string; rows: string[][]; head: boolean };

const ENTITIES: Record<string, string> = { amp: "&", nbsp: " ", lt: "<", gt: ">", quot: '"', apos: "'", rsquo: "'", lsquo: "'", ndash: "-", mdash: "-" };

const text = (html: string) =>
  noEmDash(
    html
      .replace(/<[^>]+>/g, " ")
      .replace(/&#(x?)([0-9a-f]+);/gi, (_, x, n) => String.fromCodePoint(parseInt(n, x ? 16 : 10)))
      .replace(/&([a-z]+);/gi, (all, name) => ENTITIES[name.toLowerCase()] ?? all)
      .replace(/\s+/g, " ")
      .trim(),
  );

/**
 * A row with only one filled cell is a heading for the rows under it. Empty rows and columns that are empty all
 * the way down are dropped. The row of column names is repeated under every heading that follows it.
 */
export function tableSections(html: string, title: string): TableSection[] {
  const out: TableSection[] = [];
  for (const [table] of html.matchAll(/<table[\s\S]*?<\/table>/gi)) {
    const rows = [...table.matchAll(/<tr\b[\s\S]*?<\/tr>/gi)]
      .map(([tr]) => [...tr.matchAll(/<t[dh]\b[\s\S]*?<\/t[dh]>/gi)].map(([cell]) => text(cell)))
      .filter((cells) => cells.some(Boolean));
    const width = Math.max(0, ...rows.map((r) => r.length));
    const used = [...Array(width).keys()].filter((i) => rows.some((r) => r.filter(Boolean).length > 1 && r[i]));
    let names: string[] | null = null;
    let current: TableSection | null = null;
    let heading = title;
    for (const r of rows) {
      const filled = r.filter(Boolean);
      if (filled.length === 1) {
        heading = filled[0];
        current = null;
        continue;
      }
      const row = used.map((i) => r[i] ?? "");
      const isNames = !names && row.some((c) => /^name$/i.test(c));
      if (isNames) names = row;
      if (!current) {
        current = { heading, rows: names && !isNames ? [names] : [], head: Boolean(names) };
        out.push(current);
      }
      current.rows.push(row);
    }
  }
  return out;
}
