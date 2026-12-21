import { notFound } from "next/navigation";
import { PHOTOS } from "@/components/DivisionCards";
import PdfButton from "@/components/PdfButton";
import PageHero from "@/components/PageHero";
import SectionCards from "@/components/SectionCards";
import { getOfficeBearerParts } from "@/lib/content";
import { intlLocale, isLang } from "@/lib/i18n";
import { navTitle } from "@/lib/nav";
import { getSettings, getUi, setting } from "@/lib/queries";

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  return { title: isLang(lang) ? await navTitle(lang, "/officials") : undefined };
}

/** The Office Bearers front page: three parts, each opening its own page. */
export default async function OfficialsPage({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const [ui, s, title, parts] = await Promise.all([getUi(lang), getSettings(), navTitle(lang, "/officials"), getOfficeBearerParts()]);
  const t = (k: string) => setting(s, k, lang);
  const branchCount = parts.divisions.reduce((n, d) => n + d.branches.length, 0);
  const cards = [
    { href: "/officials/central", photo: PHOTOS.headquarter, title: t("officials.card.central"), sub: t("officials.central.sub"), count: parts.central.length, unit: t("officials.unit.people") },
    { href: "/officials/divisional", photo: PHOTOS.bridge, title: t("officials.card.divisional"), sub: t("officials.divisional.sub"), count: parts.divisions.length, unit: t("officials.unit.divisions") },
    { href: "/officials/branch", photo: PHOTOS.jammu, title: t("officials.card.branch"), sub: t("officials.branch.sub"), count: branchCount, unit: t("officials.unit.branches") },
  ] as const;
  return (
    <>
      <PageHero action={<PdfButton scope={{ kind: "all" }} lang={lang} label={ui.print} error={ui.errGeneric} />} lang={lang} title={title} sub={t("officials.sub")} crumbs={[{ href: `/${lang}`, label: ui.home }, { label: title }]} />
      <div className="mx-auto max-w-wrap px-5 py-12 sm:px-8 sm:py-14">
        <SectionCards open={t("officials.open")} cards={cards.map((c) => ({ ...c, href: `/${lang}${c.href}`, badge: `${c.count.toLocaleString(intlLocale(lang))} ${c.unit}` }))} />
      </div>
    </>
  );
}
