import { notFound } from "next/navigation";
import { Suspense } from "react";
import PageFallback from "@/components/PageFallback";
import type { Metadata } from "next";
import PageHero from "@/components/PageHero";
import SafeHtml from "@/components/SafeHtml";
import { isLang, prerenderLocales } from "@/lib/i18n";
import { getPage, getPages } from "@/lib/content";
import { getUi, pick } from "@/lib/queries";

type Props = { params: Promise<{ lang: string; slug: string }> };

export async function generateStaticParams() {
  const pages = await getPages(".");
  return prerenderLocales.flatMap((lang) => pages.slice(0, 3).map((p) => ({ lang, slug: p.slug })));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang, slug } = await params;
  if (!isLang(lang)) return {};
  const p = await getPage(slug);
  return p ? { title: pick(lang, p.titleEn, p.titleHi, p.i18n?.title) } : {};
}

/** Any static page stored in the database (handbooks, results, committee lists …). */
export default function StaticPage({ params }: Props) {
  return (
    <Suspense fallback={<PageFallback />}>
      <StaticPageContent params={params} />
    </Suspense>
  );
}

async function StaticPageContent({ params }: Props) {
  const { lang, slug } = await params;
  if (!isLang(lang)) notFound();
  const page = await getPage(slug);
  if (!page || !page.contentHtml.trim()) notFound();
  const ui = await getUi(lang);
  const title = pick(lang, page.titleEn, page.titleHi, page.i18n?.title);
  return (
    <>
      <PageHero lang={lang} title={title} crumbs={[{ href: `/${lang}`, label: ui.home }, { label: title }]} />
      <div className="mx-auto max-w-5xl px-5 py-12 sm:px-8">
        <div className="border border-line bg-white p-6 sm:p-10">
          <SafeHtml html={pick(lang, page.contentHtml, page.contentHtmlHi, page.i18n?.content)} />
        </div>
      </div>
    </>
  );
}
