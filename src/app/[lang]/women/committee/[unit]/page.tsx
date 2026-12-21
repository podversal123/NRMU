import { notFound } from "next/navigation";
import { Suspense } from "react";
import PageFallback from "@/components/PageFallback";
import { WingUnit } from "@/components/WingPages";
import { getCommittee } from "@/lib/content";
import { isLang, prerenderLocales } from "@/lib/i18n";
import { getSettings, setting } from "@/lib/queries";
import { committeeUnits } from "@/lib/wings";

type Props = { params: Promise<{ lang: string; unit: string }> };

export async function generateStaticParams() {
  const units = committeeUnits(await getCommittee("women"), "en", "").map((u) => u.slug);
  return prerenderLocales.flatMap((lang) => [...new Set(["all", "central", ...units])].map((unit) => ({ lang, unit })));
}

export async function generateMetadata({ params }: Props) {
  const { lang, unit } = await params;
  if (!isLang(lang)) return {};
  const s = await getSettings();
  if (unit === "all") return { title: setting(s, "ui.fdAll", lang) };
  const central = setting(s, "wings.central", lang);
  return { title: committeeUnits(await getCommittee("women"), lang, central).find((u) => u.slug === unit)?.label ?? central };
}

export default function WomenUnit({ params }: Props) {
  return (
    <Suspense fallback={<PageFallback />}>
      <Content params={params} />
    </Suspense>
  );
}

async function Content({ params }: Props) {
  const { lang, unit } = await params;
  if (!isLang(lang)) notFound();
  return <WingUnit lang={lang} wing="women" unit={unit} />;
}
