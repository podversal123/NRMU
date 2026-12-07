import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import MeetingFan from "@/components/MeetingFan";
import PageFallback from "@/components/PageFallback";
import PageHero from "@/components/PageHero";
import { getPublicMeetings, getPublicMeetingTypes } from "@/lib/content";
import { isLang } from "@/lib/i18n";
import { fanItems } from "@/lib/meeting-fan";
import { navTitle, ownSectionKinds } from "@/lib/nav";
import { getSettings, getUi, pick, setting } from "@/lib/queries";
import { whenIst } from "@/lib/when";

type Props = { params: Promise<{ lang: string; type: string }> };

export async function generateMetadata({ params }: Props) {
  const { lang, type } = await params;
  if (!isLang(lang) || !/^\d+$/.test(type)) return {};
  const k = (await getPublicMeetingTypes()).find((x) => x.id === Number(type));
  return k ? { title: pick(lang, k.nameEn, k.nameHi, k.i18n?.name) } : {};
}

export default function MeetingTypePage({ params }: Props) {
  return (
    <Suspense fallback={<PageFallback />}>
      <Content params={params} />
    </Suspense>
  );
}

async function Content({ params }: Props) {
  const { lang, type } = await params;
  if (!isLang(lang) || !/^\d+$/.test(type)) notFound();
  const kinds = await getPublicMeetingTypes();
  const kind = kinds.find((x) => x.id === Number(type));
  if (!kind) notFound();
  const [ui, s, parent, rows, own] = await Promise.all([getUi(lang), getSettings(), navTitle(lang, "/meetings"), getPublicMeetings(kind.id), ownSectionKinds()]);
  const t = (k: string) => setting(s, k, lang);
  const title = pick(lang, kind.nameEn, kind.nameHi, kind.i18n?.name);
  // kinds inside this one (Opening Speech, Regular Agenda Meeting, Informal Meeting inside PNM), and the kind this one sits inside
  const subs = kinds.filter((x) => x.parentId === kind.id);
  const up = kind.parentId ? kinds.find((x) => x.id === kind.parentId) : undefined;
  const upCrumb = up ? [{ href: `/${lang}/meetings/${up.id}`, label: pick(lang, up.nameEn, up.nameHi, up.i18n?.name) }] : [];
  return (
    <>
      <PageHero lang={lang} title={title} sub={t("meetings.sub")} crumbs={[{ href: `/${lang}`, label: ui.home }, ...(own.has(up?.id ?? kind.id) ? [] : [{ href: `/${lang}/meetings`, label: parent }]), ...upCrumb, { label: title }]} />
      <div className="mx-auto max-w-wrap px-5 pb-6 pt-2 sm:px-8">
        {subs.length > 0 && (
          <div className="mb-10">
            <MeetingFan items={fanItems(lang, subs, kinds, t("meetings.unit"))} open={t("meetings.open")} />
          </div>
        )}
        {rows.length ? (
          <ul className="divide-y divide-line border-y border-line">
            {rows.map((m) => (
              <li key={m.id}>
                <Link href={`/${lang}/meetings/${kind.id}/${m.id}`} className="group block py-5 sm:py-6">
                  <p className="font-display text-lg font-bold text-brand">{whenIst(m.startsAt, lang)}</p>
                  <h2 className="mt-1 text-xl font-medium leading-snug group-hover:underline group-hover:decoration-signal group-hover:decoration-2 group-hover:underline-offset-4">{pick(lang, m.titleEn, m.titleHi, m.i18n?.title)}</h2>
                  <p className="mt-1 text-muted">{[pick(lang, m.venueEn, m.venueHi, m.i18n?.venue), pick(lang, m.divisionEn, m.divisionHi, m.divisionI18n?.name)].filter(Boolean).join(" · ")}</p>
                </Link>
              </li>
            ))}
          </ul>
        ) : subs.length ? null : (
          <p className="text-muted">{t("meetings.empty")}</p>
        )}
      </div>
    </>
  );
}
