import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import PageFallback from "@/components/PageFallback";
import PageHero from "@/components/PageHero";
import PostGrid from "@/components/PostGrid";
import { intlLocale, isLang, type Lang } from "@/lib/i18n";
import { magazinePlan, subscribedUntil } from "@/lib/magazine";
import { getMember } from "@/lib/member-auth";
import SubscribeButton from "./SubscribeButton";
import { getPostsByCategory } from "@/lib/content";
import { getSettings, setting, getUi } from "@/lib/queries";
import { navTitle } from "@/lib/nav";

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  return { title: isLang(lang) ? await navTitle(lang, "/e-magazine") : undefined };
}

/** Issues of the e-magazine: posts in the category set by "config.emagazine.category", each with its PDF attached. */
export default async function EMagazinePage({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const ui = await getUi(lang);
  const s = await getSettings();
  const [posts, title] = await Promise.all([getPostsByCategory(setting(s, "config.emagazine.category", lang), 60), navTitle(lang, "/e-magazine")]);
  return (
    <>
      <PageHero lang={lang} title={title} crumbs={[{ href: `/${lang}`, label: ui.home }, { label: title }]} />
      <div className="mx-auto max-w-wrap px-5 py-14 sm:px-8">
        {await (async () => {
          const issues = posts.length ? <PostGrid rows={posts} lang={lang} /> : <p className="text-muted">{ui.noItems}</p>;
          // free until Razorpay keys and a price are set; then only subscribers see the issues
          return (await magazinePlan()) ? (
            <Suspense fallback={<PageFallback />}>
              <Subscribers lang={lang} title={title}>{issues}</Subscribers>
            </Suspense>
          ) : (
            issues
          );
        })()}
      </div>
    </>
  );
}

async function Subscribers({ lang, title, children }: { lang: Lang; title: string; children: React.ReactNode }) {
  const [ui, plan, member] = await Promise.all([getUi(lang), magazinePlan(), getMember()]);
  const until = member ? await subscribedUntil(member.id) : null;
  if (until)
    return (
      <>
        <p className="mb-6 font-medium">{ui.magActive} {until.toLocaleDateString(intlLocale(lang), { dateStyle: "long", timeZone: "Asia/Kolkata" })}</p>
        {children}
      </>
    );
  return (
    <div className="mx-auto max-w-xl rounded-xl border border-line bg-white p-8 text-center">
      <p className="text-lg font-semibold">{ui.magLocked}</p>
      {plan && <p className="mt-2 text-3xl font-bold text-brand">₹{plan.rupees.toLocaleString(intlLocale(lang))}</p>}
      <div className="mt-6">
        {member ? (
          <SubscribeButton label={ui.magSubscribe} error={ui.magError} title={title} />
        ) : (
          <Link href={`/${lang}/member/login`} className="btn-primary inline-block px-6 py-3">{ui.magSignIn}</Link>
        )}
      </div>
    </div>
  );
}
