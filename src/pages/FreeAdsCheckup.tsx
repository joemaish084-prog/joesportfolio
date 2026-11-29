import { useEffect } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Check, ChevronRight, MessageCircle, SearchCheck } from "lucide-react";
import { Seo } from "@/components/Seo";
import { Footer } from "@/components/Footer";
import { AgencyNavigation } from "@/components/agency/AgencyNavigation";
import { ServiceHeroVisual } from "@/components/services/ServiceVisuals";
import { PairedTitle, TypePairScope } from "@/components/type/TypePair";
import { freeAdsCheckup as page } from "@/data/freeAdsCheckup";
import { getServicePageBySlug } from "@/data/servicePages";
import { getServiceVisuals } from "@/data/serviceVisuals";
import { SERVICE_TYPE_PAIRS } from "@/lib/typePairs";
import { freeAdsCheckupHead } from "@/seo/pageHeads";

/** Same label and pre-filled message as the button on /agency/digital-marketing-kenya. */
const whatsapp = getServicePageBySlug("digital-marketing-kenya")!.hero!.whatsapp;

function WhatsAppCta({ className = "" }: { className?: string }) {
  return (
    <a
      href={`https://wa.me/254704700160?text=${encodeURIComponent(whatsapp.message)}`}
      target="_blank"
      rel="noopener noreferrer"
      className={`inline-flex items-center gap-2 rounded-full bg-primary px-7 py-3.5 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 ${className}`}
    >
      <MessageCircle className="h-4 w-4 flex-shrink-0" aria-hidden="true" />
      {whatsapp.label}
    </a>
  );
}

/** Shares its layout and type pairing with /agency/digital-marketing-kenya (see AgencyService). */
const FreeAdsCheckup = () => {
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  // The portrait from the audit page: a real photo with no text inside it.
  const visuals = getServiceVisuals("digital-marketing-audit")!;

  return (
    <>
      <Seo {...freeAdsCheckupHead()} />

      <div className="service-page min-h-screen bg-background text-foreground">
        <AgencyNavigation solid />
        <TypePairScope as="main" pair={SERVICE_TYPE_PAIRS["digital-marketing-kenya"].pair} className="mx-auto max-w-5xl px-5 pb-24 pt-10 sm:px-8">
          <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            <Link to="/" className="inline-flex items-center gap-2 transition-colors hover:text-primary">
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Agency
            </Link>
            <ChevronRight className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
            <span className="font-medium text-foreground">{page.label}</span>
          </nav>

          <div className="relative mt-10 grid items-center gap-9 rounded-3xl border border-border bg-gradient-to-br from-primary/[0.05] via-card to-background p-5 sm:p-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,380px)] lg:gap-12">
            <header data-track-location="free_checkup_hero" className="max-w-3xl">
              <p className="inline-flex items-center gap-2 text-sm font-semibold uppercase tracking-[0.18em] text-primary">
                <SearchCheck className="h-4 w-4" aria-hidden="true" />
                {page.label}
              </p>
              <PairedTitle className="mt-5" main={page.headline} />
              <p className="mt-4 text-balance text-xl font-semibold leading-snug text-foreground sm:text-2xl">{page.subline}</p>
              <WhatsAppCta className="mt-8" />
            </header>
            <ServiceHeroVisual visuals={{ hero: visuals.hero, heroLabel: visuals.heroLabel }} />
          </div>

          <section className="mt-20">
            <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">What you get</h2>
            <p className="mt-7 flex max-w-3xl items-start gap-3 text-base leading-relaxed text-foreground/85">
              <Check className="mt-1 h-5 w-5 flex-shrink-0 text-primary" aria-hidden="true" />
              {page.whatYouGet}
            </p>
          </section>

          <section className="mt-20">
            <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">How it works</h2>
            <ol className="mt-7 space-y-5">
              {page.steps.map((step, i) => (
                <li key={step} className="flex items-start gap-5">
                  <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full bg-primary text-sm font-bold text-primary-foreground" aria-hidden="true">
                    {i + 1}
                  </span>
                  <p className="pt-1.5 text-base leading-relaxed text-foreground/85">{step}</p>
                </li>
              ))}
            </ol>
          </section>

          <section className="mt-20">
            <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">Who it's for</h2>
            <p className="mt-7 flex max-w-3xl items-start gap-3 text-base leading-relaxed text-foreground/85">
              <Check className="mt-1 h-5 w-5 flex-shrink-0 text-primary" aria-hidden="true" />
              {page.whoFor}
            </p>
          </section>

          <section className="mt-20">
            <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">Cost</h2>
            <div className="mt-7 rounded-2xl border border-border bg-card p-6 sm:p-8">
              <p className="max-w-2xl text-base leading-relaxed text-foreground/85">{page.cost}</p>
            </div>
          </section>

          <section aria-labelledby="checkup-faqs" className="mt-20">
            <h2 id="checkup-faqs" className="text-2xl font-bold tracking-tight sm:text-3xl">FAQ</h2>
            <dl className="mt-7 divide-y divide-border border-y border-border">
              {page.faqs.map((faq) => (
                <div key={faq.q} className="py-6">
                  <dt className="text-base font-bold tracking-tight">{faq.q}</dt>
                  <dd className="mt-2 text-base leading-relaxed text-muted-foreground">{faq.a}</dd>
                </div>
              ))}
            </dl>
          </section>

          <section data-track-location="free_checkup_cta" className="mt-16 rounded-2xl border border-border bg-card p-8 text-center sm:p-12">
            <WhatsAppCta />
          </section>
        </TypePairScope>
        <Footer />
      </div>
    </>
  );
};

export default FreeAdsCheckup;
