import { noEmDash } from "@/lib/text";

/*
 * The hand-made tables of the old committee pages, rebuilt as clean ones for the page and the PDF. In the old
 * HTML a cell is merged where it should not be, one address is typed over two or three rows, and some columns
 * have no name or are empty all the way down.
 */
export type CleanTable = { title: string; columns: string[]; rows: string[][] };

type Cell = { text: string; width: string; colspan: number; rowspan: number };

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

const attr = (tag: string, name: string) => tag.match(new RegExp(`\\b${name}\\s*=\\s*["']?(\\d+)`, "i"))?.[1] ?? "";

const cellsOf = (tr: string): Cell[] =>
  [...tr.matchAll(/<t[dh]\b([^>]*)>([\s\S]*?)<\/t[dh]>/gi)].map(([, tag, inner]) => ({
    text: text(inner),
    width: attr(tag, "width"),
    colspan: Number(attr(tag, "colspan")) || 1,
    rowspan: Number(attr(tag, "rowspan")) || 1,
  }));

/** Null when the table has no row of column names (a "Name" cell), so there is nothing safe to rebuild it from. */
function cleanTable(table: string): CleanTable | null {
  const all = [...table.matchAll(/<tr\b[\s\S]*?<\/tr>/gi)].map(([tr]) => cellsOf(tr));
  const at = all.findIndex((r) => r.some((c) => /^name$/i.test(c.text)));
  if (at < 0) return null;
  const head = all[at];
  const columns = head.flatMap((c) => [c.text, ...Array<string>(c.colspan - 1).fill("")]);
  const title = all
    .slice(0, at)
    .flatMap((r) => r.map((c) => c.text).filter(Boolean))
    .join(" ");

  // where every column has a width of its own, a cell's width says which column it belongs to, even when the
  // cells before it are missing from the row
  const widths = head.map((c) => c.width);
  const byWidth = head.every((c) => c.colspan === 1 && c.width) && new Set(widths).size === widths.length;

  const rows: string[][] = [];
  const held: number[] = []; // rows still to come that a merged cell from above covers, column by column
  for (const cells of all.slice(at + 1)) {
    const row = Array<string>(columns.length).fill("");
    if (byWidth && cells.every((c) => c.colspan === 1 && widths.includes(c.width))) {
      for (const c of cells) row[widths.indexOf(c.width)] = c.text;
    } else {
      const span = cells.reduce((n, c) => n + c.colspan, 0);
      // a row with a cell for every column proves that the merge above it is a mistake
      if (span >= columns.length) held.length = 0;
      let i = 0;
      for (const c of cells) {
        while (held[i] > 0) held[i++]--;
        row[i] = c.text;
        for (let k = 0; k < c.colspan; k++) held[i++] = c.rowspan - 1;
      }
    }
    if (row.some(Boolean)) rows.push(row);
  }

  // the second and third line of an address go back into the address above
  const address = columns.findIndex((c) => /address/i.test(c));
  const joined: string[][] = [];
  for (const row of rows) {
    const last = joined.at(-1);
    if (last && address >= 0 && row.every((cell, i) => i === address || !cell)) last[address] = `${last[address]} ${row[address]}`.trim();
    else joined.push(row);
  }

  const used = columns.map((_, i) => i).filter((i) => joined.some((r) => r[i]));
  return {
    title,
    columns: used.map((i) => columns[i] || (joined.some((r) => r[i].includes("@")) ? "Email" : "")),
    rows: joined.map((r) => used.map((i) => r[i])),
  };
}

export const cleanTables = (html: string) =>
  [...html.matchAll(/<table[\s\S]*?<\/table>/gi)].map(([t]) => cleanTable(t)).filter((t): t is CleanTable => t !== null);

/** The same tables as headed lists of rows for the PDF, the column names first. */
export type TableSection = { heading: string; rows: string[][]; head: boolean };

export const tableSections = (html: string, title: string): TableSection[] =>
  cleanTables(html).map((t) => ({ heading: t.title || title, rows: [t.columns, ...t.rows], head: true }));
