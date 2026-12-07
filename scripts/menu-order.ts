/**
 * Sets the header menu to the order the client asked for, with the Negotiating Forum as its own section:
 * Home, NRMU Wall, Office Bearers, Wings, Meetings, Negotiating Forum, Media, Orders & Circulars, E-Magazine, Grievance.
 * Run once: npx tsx --env-file=.env.local scripts/menu-order.ts
 * It changes the live database, so run it together with the deployment.
 */
import { neon } from "@neondatabase/serverless";

const ORDER = ["", "/feed", "/officials", "#wings", "/meetings", "/meetings/5", "#media", "/orders", "/e-magazine", "/grievance"];

async function main() {
  const sql = neon(process.env.DATABASE_URL!);
  const rows = await sql`select id, label_en, href, parent_id, sort from nav_items where area = 'header' order by sort, id`;
  const top = (href: string) => {
    // "Wings" and "Media" have no page of their own (their address is "#"), so they are found by name
    const found = href.startsWith("#")
      ? rows.filter((r) => r.parent_id === null && String(r.label_en).toLowerCase() === href.slice(1))
      : rows.filter((r) => r.href === href && (r.parent_id === null || href === "/meetings/5"));
    if (found.length !== 1) throw new Error(`Expected one menu item for "${href}", found ${found.length}. Nothing was changed.`);
    return found[0];
  };
  const items = ORDER.map(top);
  console.log("Before:", items.map((r) => `${r.label_en} [parent ${r.parent_id ?? "-"}, sort ${r.sort}]`).join("; "));
  await sql.transaction(items.map((r, i) => sql`update nav_items set parent_id = null, sort = ${i} where id = ${r.id}`));
  // the menu has ten sections, so the long name is shortened to fit on one line
  await sql`update nav_items set label_en = 'Negotiating Forum', label_hi = 'वार्ता मंच' where id = ${items[5].id}`;
  console.log("Done:", items.map((r) => r.label_en).join(" – "));
}

main().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
