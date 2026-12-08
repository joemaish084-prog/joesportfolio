import { useEffect } from "react";
import { AgencyNavigation } from "@/components/agency/AgencyNavigation";
import { AgencyPageCta, AgencyPageFooter, AgencyPageHeader } from "@/components/agency/AgencyPageSections";
import { CaseStudyLibrary } from "@/components/case-studies/CaseStudyLibrary";
import { Seo } from "@/components/Seo";
import { TypePairScope } from "@/components/type/TypePair";
import { PAGE_TYPE_PAIRS } from "@/lib/typePairs";
import { agencyCaseStudiesHead } from "@/seo/agencyHeads";

const header = {
  label: "Case studies",
  heading: "Digital marketing case studies in Kenya",
  intro: "Meta Ads, Google Ads and social media campaigns in full: the numbers, the strategy and how each result was tracked. Clients are not named; the figures are real.",
};

export default function AgencyCaseStudies() {
  // A link to one study is scrolled to by the library; anything else starts at the top.
  useEffect(() => {
    if (!window.location.hash) window.scrollTo({ top: 0, behavior: "instant" });
  }, []);

  return (
    <div className="agency-page min-h-screen bg-background">
      <Seo {...agencyCaseStudiesHead} />
      <AgencyNavigation />
      <TypePairScope as="main" pair={PAGE_TYPE_PAIRS.results.pair}>
        <AgencyPageHeader page={header} pairMain="Digital marketing" />
        <div className="container mx-auto px-4 pb-20">
          <div className="mx-auto max-w-6xl">
            <CaseStudyLibrary />
          </div>
        </div>
        <AgencyPageCta />
      </TypePairScope>
      <AgencyPageFooter />
    </div>
  );
}
