import { notFound } from "next/navigation";
import { WingReports } from "@/components/WingPages";
import { isLang } from "@/lib/i18n";
import { navTitle } from "@/lib/nav";

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  return { title: isLang(lang) ? await navTitle(lang, "/women#reports") : undefined };
}

export default async function WomenReports({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  return <WingReports lang={lang} wing="women" />;
}
