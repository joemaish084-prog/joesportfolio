import { PORTFOLIO_PATH } from "@/lib/publicViews";
import { absoluteUrl, canonicalUrl } from "./headMeta";

const profileUrl = canonicalUrl(PORTFOLIO_PATH);

export const portfolioPerson = {
  "@type": "Person",
  "@id": `${profileUrl}#person`,
  name: "Joseph Maina",
  alternateName: "Joseph Isaac Maina",
  url: profileUrl,
  image: absoluteUrl("/joseph-maina.jpg"),
  jobTitle: "Digital Marketing Specialist",
  sameAs: [
    "https://www.behance.net/joemaish",
    "https://www.linkedin.com/in/joseph-isaac-m-33a9a611b/",
    "https://x.com/Joemkush15",
    "https://www.instagram.com/m_k_ush_/",
  ],
};
