import Link from "next/link";
import { notFound } from "next/navigation";
import PdfButton from "@/components/PdfButton";
import { getOfficeBearerParts, type OfficePerson } from "@/lib/content";
import { isLang, prerenderLocales, type Lang } from "@/lib/i18n";
import { navTitle } from "@/lib/nav";
import { dobText } from "@/lib/text";
import { getSettings, getUi, pick, setting } from "@/lib/queries";

export function generateStaticParams() {
  return prerenderLocales.map((lang) => ({ lang }));
}

export const metadata = { robots: { index: false } };

function People({ people, lang }: { people: OfficePerson[]; lang: Lang }) {
  return (
    <table className="w-full table-fixed border-collapse text-sm [overflow-wrap:anywhere]">
      <tbody>
        {people.map((p) => (
          <tr key={p.id} className="break-inside-avoid border-b border-line align-top">
            <td className="w-[35%] py-1 pe-3 font-medium">{pick(lang, p.nameEn, p.nameHi, p.i18n?.name)}</td>
            <td className="w-[35%] py-1 pe-3">{[pick(lang, p.designationEn, p.designationHi, p.designationI18n?.name), p.placeLabel].filter(Boolean).join(", ")}</td>
            <td className="w-[30%] py-1">
              {p.phone}
              {p.email && <span className="block">{p.email}</span>}
              {p.dob && <span className="block">DOB: {dobText(p.dob)}</span>}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** Every office bearer on one page, made to be printed: central, then each division with its branches. */
export default async function PrintOfficials({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const [ui, s, title, parts] = await Promise.all([getUi(lang), getSettings(), navTitle(lang, "/officials"), getOfficeBearerParts()]);
  const t = (k: string) => setting(s, k, lang);
  return (
    <div className="mx-auto max-w-3xl px-5 py-8 print:max-w-none print:px-0 print:py-0">
      <div className="mb-6 flex items-center justify-between gap-4 print:hidden">
        <Link href={`/${lang}/officials`} className="inline-flex min-h-11 items-center font-medium text-brand">← {title}</Link>
        <PdfButton scope={{ kind: "all" }} lang={lang} label={ui.print} error={ui.errGeneric} />
      </div>
      <h1 className="font-display text-2xl font-bold">{t("org.name")}: {title}</h1>
      <h2 className="mb-2 mt-6 text-lg font-bold text-brand">{t("officials.card.central")}</h2>
      <People people={parts.central} lang={lang} />
      {parts.divisions.map((d) => (
        <section key={d.division.id}>
          <h2 className="mb-2 mt-8 break-after-avoid text-lg font-bold text-brand">{pick(lang, d.division.nameEn, d.division.nameHi, d.division.i18n?.name)}</h2>
          <People people={[...d.leaders, ...d.body]} lang={lang} />
          {d.branches
            .filter((b) => b.people.length)
            .map((b) => (
              <div key={b.branch.id}>
                <h3 className="mb-1 mt-4 break-after-avoid font-semibold">{pick(lang, b.branch.nameEn, b.branch.nameHi, b.branch.i18n?.name)}</h3>
                <People people={b.people} lang={lang} />
              </div>
            ))}
        </section>
      ))}
    </div>
  );
}
