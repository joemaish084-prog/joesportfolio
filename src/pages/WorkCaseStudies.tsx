import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { WorkPageLayout } from "@/components/WorkPageLayout";
import { CaseStudyLibrary } from "@/components/case-studies/CaseStudyLibrary";
import { caseStudies } from "@/data/caseStudies";
import { caseStudyWriteUps } from "@/data/caseStudyWriteUps";
import { STATIC_HEADS } from "@/seo/heads";

const WorkCaseStudies = () => {
  return (
    <WorkPageLayout
      seo={STATIC_HEADS.workCaseStudies}
      backHref="/portfolio#case-study"
      eyebrow="Case studies"
      title={
        <>
          Digital Marketing <span className="text-gradient">Case Studies</span> in Kenya
        </>
      }
      intro="Meta Ads, Google Ads and social media campaigns for brands in Nairobi and across Kenya, with tracked results, campaign strategy and attribution details."
      meta={[`${caseStudies.length} in-depth`, `${caseStudyWriteUps.length} written breakdowns`, "Newest first"]}
    >
      <CaseStudyLibrary />

      <section className="mt-16 rounded-3xl border border-border bg-card/60 p-8 text-center sm:p-12">
        <h2 className="text-2xl sm:text-3xl font-display font-bold tracking-tight">Want results like these?</h2>
        <p className="mx-auto mt-3 max-w-xl text-muted-foreground">
          Tell me about your brand and your numbers, and I will tell you plainly what I would change first.
        </p>
        <Button variant="gradient" size="lg" asChild className="mt-7">
          <a href="/portfolio#contact" className="gap-2">
            Let's work together
            <ArrowRight className="h-5 w-5" />
          </a>
        </Button>
      </section>
    </WorkPageLayout>
  );
};

export default WorkCaseStudies;
