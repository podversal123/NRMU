import Dropdown from "@/components/Dropdown";
import { asc } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { requireAdmin } from "@/lib/auth";
import { LANGUAGES } from "@/lib/i18n";
import { secondLang } from "@/lib/i18n-form";
import { SubmitButton } from "../../SubmitButton";
import { LanguagePicker } from "../../OtherLanguages";
import { Card, Field, Notice, PageTitle, inputCls } from "../../ui";
import { saveChips, saveNav } from "./actions";

// Always depends on the signed-in admin, so it is rendered per request.
export const instant = false;
export const metadata = { title: "Menus & links" };
const small = "w-full rounded-lg border-2 border-line bg-white px-2.5 py-2.5 text-base focus:border-ink lg:py-1.5 lg:text-sm focus:outline-none";

export default async function NavigationAdmin({ searchParams }: { searchParams: Promise<{ saved?: string; lang?: string }> }) {
  await requireAdmin(["super_admin"]);
  const sp = await searchParams;
  // The second label column shows Hindi or another language chosen at the top.
  const lang2 = secondLang(sp.lang);
  const second = LANGUAGES.find((l) => l.code === lang2)!;
  const label2 = (n: { labelHi: string | null; i18n: Record<string, Record<string, string | undefined> | undefined> }) => (lang2 === "hi" ? n.labelHi : n.i18n.label?.[lang2]) ?? "";
  const db = getDb();
  const [nav, chips] = await Promise.all([
    db.select().from(schema.navItems).orderBy(asc(schema.navItems.area), asc(schema.navItems.sort)),
    db.select().from(schema.searchChips).orderBy(asc(schema.searchChips.sort)),
  ]);
  // An item can go under a top-level menu item, or one level deeper under a dropdown item (it then opens to the side).
  const byId = new Map(nav.map((n) => [n.id, n]));
  const parents = nav
    .filter((p) => p.area === "header" && (!p.parentId || !byId.get(p.parentId)?.parentId))
    .map((p) => ({ id: p.id, label: p.parentId ? `${byId.get(p.parentId)?.labelEn} › ${p.labelEn}` : p.labelEn }));

  return (
    <>
      <PageTitle title="Menus & links" sub="Website menu, footer links and popular searches." />
      {sp.saved && <Notice>Saved. The public website is updated.</Notice>}

      <Card>
        <h2 className="font-display text-2xl font-bold">Menu & footer links</h2>
        <p className="mt-1 text-sm text-muted">Path starts with “/” (for example /orders); use # for a heading that only opens a dropdown; an empty path is the home page. “Under” puts an item inside a header dropdown. Areas: header = menu bar, footer = Explore list, links = Important links (full https:// address), policy = legal links at the bottom.</p>
        <div className="mt-4"><LanguagePicker value={lang2} /></div>
        <form action={saveNav} className="mt-5 space-y-3">
          <input type="hidden" name="lang2" value={lang2} />
          <input type="hidden" name="navIds" value={nav.map((n) => n.id).join(",")} />
          <div className="hidden grid-cols-[5rem_1fr_1fr_9rem_8rem_4rem_4rem_4rem] gap-2 border-b-2 border-brand pb-2 text-sm font-bold text-ink lg:grid">
            <span>Where</span><span>English</span><span>{second.native}</span><span>Path</span><span>Under</span><span>Order</span><span>Show</span><span>Delete</span>
          </div>
          {nav.map((n) => (
            <div key={n.id} className="grid grid-cols-1 items-center gap-2 lg:grid-cols-[5rem_1fr_1fr_9rem_8rem_4rem_4rem_4rem]">
              <span className="text-xs font-bold uppercase text-muted">{n.area}</span>
              <input name={`nav_labelEn_${n.id}`} defaultValue={n.labelEn} className={small} aria-label="English label" />
              <input name={`nav_label2_${n.id}`} defaultValue={label2(n)} lang={lang2} className={small} aria-label={`${second.name} label`} />
              <input name={`nav_href_${n.id}`} defaultValue={n.href} className={small} aria-label="Path" />
              <Dropdown name={`nav_parent_${n.id}`} defaultValue={n.parentId ?? ""} className={small} aria-label="Dropdown of">
                <option value="">Top level</option>
                {parents.filter((p) => p.id !== n.id).map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
              </Dropdown>
              <input type="number" name={`nav_sort_${n.id}`} defaultValue={n.sort} className={small} aria-label="Order" />
              <input type="checkbox" name={`nav_active_${n.id}`} defaultChecked={n.active} className="h-6 w-6" aria-label="Show" />
              <input type="checkbox" name={`nav_delete_${n.id}`} className="h-6 w-6" aria-label="Delete" />
            </div>
          ))}
          <div className="mt-6 rounded-xl border-2 border-dashed border-line bg-paper p-5">
            <h3 className="text-lg font-bold">Add a new link</h3>
            <p className="mt-0.5 text-sm text-muted">Fill this and press "Save menu" below.</p>
            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
              <Field label="Where should it show?">
                <Dropdown name="nav_area_new" defaultValue="header" className={inputCls}>
                  <option value="header">Top menu bar</option>
                  <option value="footer">Footer: Explore list</option>
                  <option value="links">Footer: Important links</option>
                  <option value="policy">Footer: Legal links</option>
                  <option value="quick">Quick links</option>
                </Dropdown>
              </Field>
              <Field label="Link name (English)"><input name="nav_labelEn_new" className={inputCls} /></Field>
              <Field label={`Link name (${second.name})`}><input name="nav_label2_new" lang={lang2} className={inputCls} /></Field>
              <Field label="Page address" hint="Like /orders, or a full https:// address."><input name="nav_href_new" className={inputCls} /></Field>
              <Field label="Inside which menu?" hint="Only for the top menu bar.">
                <Dropdown name="nav_parent_new" defaultValue="" className={inputCls} aria-label="Dropdown of">
                  <option value="">Not inside any (main item)</option>
                  {parents.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
                </Dropdown>
              </Field>
              <Field label="Position number" hint="Smaller comes first."><input type="number" name="nav_sort_new" className={inputCls} /></Field>
            </div>
          </div>
          <SubmitButton>Save menu</SubmitButton>
        </form>
      </Card>

      <Card className="mt-8">
        <h2 className="font-display text-2xl font-bold">Popular searches</h2>
        <form action={saveChips} className="mt-4 max-w-xl space-y-3">
          <textarea name="terms" rows={4} defaultValue={chips.map((c) => c.term).join("\n")} className={inputCls} />
          <p className="text-xs text-muted">One per line. Shown as chips under the home page search box.</p>
          <SubmitButton>Save searches</SubmitButton>
        </form>
      </Card>
    </>
  );
}
