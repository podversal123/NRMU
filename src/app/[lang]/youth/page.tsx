import { notFound } from "next/navigation";
import { WingFront } from "@/components/WingPages";
import { isLang } from "@/lib/i18n";
import { navTitle } from "@/lib/nav";

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  return { title: isLang(lang) ? await navTitle(lang, "/youth") : undefined };
}

export default async function YouthPage({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  return <WingFront lang={lang} wing="youth" />;
}
