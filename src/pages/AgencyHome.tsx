import { Link } from "react-router-dom";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { AgencyNavigation, AgencySectionLinks } from "@/components/agency/AgencyNavigation";
import { AgencyHero } from "@/components/agency/AgencyHero";
import { AgencyJourney } from "@/components/agency/AgencyJourney";
import { AgencyProcess } from "@/components/agency/AgencyProcess";
import { CreativeShowcase } from "@/components/agency/AgencyVisuals";
import { MeetBadge } from "@/components/agency/MeetBadge";
import { SubHeading } from "@/components/agency/AgencyPageSections";
import { AuditForm } from "@/components/agency/AuditForm";
import { BrandsLogoMarquee } from "@/components/BrandsLogoMarquee";
import { Footer } from "@/components/Footer";
import { SectionLabel } from "@/components/SectionLabel";
import { Testimonials } from "@/components/Testimonials";
import { Seo } from "@/components/Seo";
import { TrustBar } from "@/components/TrustBar";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { agencyHomeHead } from "@/seo/agencyHomeHead";
import { AUDIT_WHATSAPP, homeFaqs, homeResults, homeServices } from "@/data/agencyHome";
import { trackSpotlight } from "@/lib/spotlight";

export default function AgencyHome() {
  return (
      <div data-agency-home className="agency-page agency-home min-h-screen bg-background">
        <Seo {...agencyHomeHead} />
        <a href="#main-content" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[110] focus:rounded-md focus:bg-background focus:px-4 focus:py-2">Skip to content</a>
        <AgencyNavigation home />
        <main id="main-content" tabIndex={-1}>
          <AgencyHero
            whatsappUrl={AUDIT_WHATSAPP}
            showAuditLink
            tagline={(
              <>
                <Link to="/agency/shopify-services" className="text-primary underline underline-offset-4">Shopify websites</Link>
                {" built to bring in sales."}
              </>
            )}
          />

          <TrustBar className="w-[calc(100%-2rem)] max-w-6xl" stats={[
            { value: "KES 2M+", heading: "ad budgets", description: "managed for Kenyan businesses" },
            { value: "Every", heading: "week", description: "WhatsApp updates on your leads and sales" },
          ]} />

          <section id="agency-results" data-track-location="home_proof" className="container mx-auto scroll-mt-24 px-4 pt-8 sm:pt-16">
            <div className="mx-auto max-w-6xl">
              <SubHeading eyebrow="Campaign proof" title="Tracked campaigns, real numbers"
                aside={<Link className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-primary hover:underline" to="/agency/results">All campaign results <ArrowRight className="h-4 w-4" aria-hidden /></Link>} />
              <div className="grid gap-4 md:grid-cols-3">
                {homeResults.map(project => (
                  <Link key={project.id} to={`/agency/case-studies#${project.id}`} onMouseMove={trackSpotlight}
                    className="spotlight surface-card group flex h-full flex-col gap-2 p-6 transition-colors hover:border-primary/40">
                    <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary">{project.tag} · {project.period}</p>
                    <h3 className="font-display text-lg font-semibold">{project.title}</h3>
                    <p className="mt-2 font-display text-3xl font-bold text-gradient tabular-nums">{project.stats[0].value}</p>
                    <p className="text-sm text-muted-foreground">{project.stats[0].label}</p>
                    <p className="mt-auto border-t border-border/60 pt-3 text-sm text-muted-foreground">
                      <strong className="text-foreground">{project.stats[1].value}</strong> {project.stats[1].label.toLowerCase()}
                    </p>
                    <span className="mt-2 inline-flex items-center gap-1.5 text-sm font-medium text-primary">View case study <ArrowUpRight className="h-4 w-4" aria-hidden /></span>
                  </Link>
                ))}
              </div>
              <p className="mt-4 text-xs text-muted-foreground">Figures come from the campaigns shown above. Past performance varies by campaign.</p>
            </div>
          </section>
          <BrandsLogoMarquee />

          <section className="container mx-auto overflow-x-clip px-4 py-20" aria-labelledby="agency-meet-title">
            <div className="mx-auto grid max-w-6xl items-center gap-8 lg:grid-cols-[1fr_1.05fr] lg:gap-16">
              <div className="space-y-4 lg:col-start-2 lg:row-start-1">
                <SectionLabel>Founder &amp; CEO · JM Marketing · Nairobi, Kenya</SectionLabel>
                <h2 id="agency-meet-title" className="font-display text-3xl font-bold md:text-4xl">
                  Meet{" "}
                  <span className="font-serif font-normal italic text-primary">Joseph</span>
                </h2>
                <p className="leading-relaxed text-muted-foreground">
                  I’m the founder and CEO of JM Marketing, a digital marketing agency in Nairobi. I help businesses get{" "}
                  <strong className="font-medium text-foreground">more customers and more sales</strong>
                  , and I judge my work on that. I don’t judge it on{" "}
                  likes or reach
                  .
                </p>
                <Button size="lg" asChild className="rounded-full"><a href="#audit">Book a Free Audit <ArrowUpRight className="h-4 w-4" aria-hidden /></a></Button>
              </div>
              <div className="lg:col-start-1 lg:row-start-1"><MeetBadge /></div>
            </div>
          </section>

          <section id="agency-services" className="container mx-auto scroll-mt-24 px-4 pb-16">
            <div className="mx-auto max-w-6xl">
              <SubHeading eyebrow="Services" title="Find the right channel"
                aside={<Link to="/agency/services" className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-primary hover:underline">Full service directory <ArrowRight className="h-4 w-4" aria-hidden /></Link>} />
              <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {homeServices.map(({ name, path, copy }) => (
                  <li key={name}>
                    <Link to={path} onMouseMove={trackSpotlight} className="spotlight surface-card group flex h-full flex-col p-6 transition-colors hover:border-primary/40">
                      <h3 className="font-display text-lg font-semibold group-hover:text-primary">{name}</h3>
                      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{copy}</p>
                    </Link>
                  </li>
                ))}
              </ul>
              <p className="mt-6 text-sm text-muted-foreground">Need help with your store? <Link to="/agency/shopify-services" className="font-semibold text-primary hover:underline">Explore Shopify services</Link>.</p>
            </div>
          </section>

          <AgencyJourney />
          <CreativeShowcase />
          <AgencyProcess id="agency-process" />

          <div id="agency-testimonials" className="scroll-mt-24">
            <Testimonials />
          </div>

          <section id="agency-faq" aria-labelledby="agency-faq-title" className="container mx-auto scroll-mt-24 px-4 py-20">
            <div className="mx-auto grid max-w-6xl gap-8 lg:grid-cols-[1fr_1.6fr] lg:gap-16">
              <div>
                <p className="mb-2 text-xs font-semibold uppercase tracking-[0.18em] text-primary">FAQ</p>
                <h2 id="agency-faq-title" className="font-display text-3xl font-bold tracking-tight md:text-4xl">Before we talk</h2>
              </div>
              <Accordion type="single" collapsible>
                {homeFaqs.map(({ question, answer }) => (
                  <AccordionItem key={question} value={question}>
                    <AccordionTrigger className="min-h-11 text-left">{question}</AccordionTrigger>
                    <AccordionContent className="text-muted-foreground"><p>{answer}</p></AccordionContent>
                  </AccordionItem>
                ))}
              </Accordion>
            </div>
          </section>

          <section id="audit" aria-labelledby="audit-title" className="scroll-mt-16 border-y border-border/60 bg-muted/30 py-20">
            <div className="container mx-auto px-4">
              <div className="mx-auto grid max-w-6xl items-start gap-8 lg:grid-cols-2 lg:gap-14">
                <div className="space-y-4">
                  <SectionLabel>Free marketing audit</SectionLabel>
                  <h2 id="audit-title" className="font-display text-3xl font-bold tracking-tight md:text-4xl">Where could your next customers come from?</h2>
                  <p className="leading-relaxed text-muted-foreground">Tell me a little about your business. I’ll get in touch to discuss where your ads, website, or tracking could do more for you.</p>
                  <Link className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-primary hover:underline" to="/agency/contact">Prefer to book a strategy call? <ArrowRight className="h-4 w-4" aria-hidden /></Link>
                </div>
                <AuditForm />
              </div>
            </div>
          </section>
        </main>
        <div className="container mx-auto px-4 py-10 text-sm text-muted-foreground">
          <AgencySectionLinks className="justify-center" />
        </div>
        <Footer />
      </div>
  );
}
