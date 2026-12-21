import { notFound } from "next/navigation";
import { Suspense } from "react";
import PageFallback from "@/components/PageFallback";
import type { Metadata } from "next";
import PageHero from "@/components/PageHero";
import PdfButton from "@/components/PdfButton";
import CommitteeTables from "@/components/CommitteeTables";
import { CommitteeSideNav, calmTitle } from "@/components/WingParts";
import { isLang, prerenderLocales } from "@/lib/i18n";
import { getPage, getPages } from "@/lib/content";
import { getSettings, getUi, pick, setting } from "@/lib/queries";
import { navTitle } from "@/lib/nav";

type Props = { params: Promise<{ lang: string; slug: string }> };

export async function generateStaticParams() {
  const pages = await getPages(setting(await getSettings(), "config.women.page_pattern", "en"));
  return prerenderLocales.flatMap((lang) => pages.map((p) => ({ lang, slug: p.slug })));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang, slug } = await params;
  if (!isLang(lang)) return {};
  const p = await getPage(slug);
  return p ? { title: calmTitle(pick(lang, p.titleEn, p.titleHi, p.i18n?.title)) } : {};
}

export default function WomenPageDetail({ params }: Props) {
  return (
    <Suspense fallback={<PageFallback />}>
      <WomenPageDetailContent params={params} />
    </Suspense>
  );
}

async function WomenPageDetailContent({ params }: Props) {
  const { lang, slug } = await params;
  if (!isLang(lang)) notFound();
  const s = await getSettings();
  const [page, section, committee, pages, ui] = await Promise.all([getPage(slug), navTitle(lang, "/women"), navTitle(lang, "/women#committee"), getPages(setting(s, "config.women.page_pattern", lang)), getUi(lang)]);
  if (!page) notFound();
  const title = calmTitle(pick(lang, page.titleEn, page.titleHi, page.i18n?.title));
  return (
    <>
      <PageHero action={<PdfButton scope={{ kind: "womenPage", slug }} lang={lang} label={ui.print} error={ui.errGeneric} />} lang={lang} title={title} crumbs={[{ href: `/${lang}`, label: ui.home }, { href: `/${lang}/women`, label: section }, { href: `/${lang}/women/committee`, label: committee }, { label: title }]} />
      <div className="mx-auto grid max-w-wrap gap-8 px-5 py-10 sm:px-8 lg:grid-cols-[minmax(0,1fr)_19rem] lg:py-12">
        <CommitteeTables html={pick(lang, page.contentHtml, page.contentHtmlHi, page.i18n?.content)} />
        {pages.length > 1 && (
          <aside className="lg:sticky lg:top-28 lg:self-start">
            <CommitteeSideNav pages={pages} lang={lang} base="women" current={slug} title={setting(s, "women.pages_title", lang)} back={committee} />
          </aside>
        )}
      </div>
    </>
  );
}
