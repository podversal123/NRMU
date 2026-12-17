import Breadcrumb from "@/components/Breadcrumb";
import type { Lang } from "@/lib/i18n";
import { getUi } from "@/lib/queries";

/**
 * Top of every inner page: a slim breadcrumb and the page title, on the plain page background with no band
 * or picture, so the content starts right away. `sub` is accepted for the callers but not shown.
 */
export default async function PageHero({
  lang,
  title,
  crumbs,
  action,
}: {
  lang: Lang;
  title: string;
  sub?: string;
  crumbs?: { href?: string; label: string }[];
  /** a button for the whole page, at the end of the title's line */
  action?: React.ReactNode;
}) {
  const ui = await getUi(lang);
  return (
    <div className="mx-auto max-w-wrap px-5 pt-6 sm:px-8 sm:pt-8">
      {crumbs && <Breadcrumb label={ui.breadcrumb} crumbs={crumbs} />}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <h1 className="text-[1.6rem] font-bold leading-tight text-ink md:text-[1.85rem]">{title}</h1>
        {action}
      </div>
    </div>
  );
}
