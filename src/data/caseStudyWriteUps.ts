import { getHubBySlug, getHubPosts } from "@/data/blogHubs";
import { metaTurnaround } from "@/data/metaTurnaroundCaseStudy";

const hub = getHubBySlug("case-studies");

/** Written campaign breakdowns from the blog, newest first. The Meta turnaround
 * is left out because the case study pages already show it in full. */
export const caseStudyWriteUps = (hub ? getHubPosts(hub) : [])
  .filter((p) => p.slug !== metaTurnaround.slug)
  .sort((a, b) => b.date.localeCompare(a.date));
