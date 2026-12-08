import { isLegacyPortfolioAnchor } from "./publicViews";

export type AgencyRoute = "home" | "pages" | "results" | "caseStudies" | "blog" | "blogHub" | "blogPost" | "calculator" | "service";

/** Which agency view an address renders, or null if it isn't an agency page. Mirrors the routes in App.tsx. */
export function agencyRoute(pathname: string, hash = ""): AgencyRoute | null {
  const path = pathname.length > 1 ? pathname.replace(/\/$/, "") : pathname;
  if (path === "/") return isLegacyPortfolioAnchor(hash) ? null : "home";
  if (/^\/agency\/(overview|services|pricing|contact)$/.test(path)) return "pages";
  if (path === "/agency/results") return "results";
  if (path === "/agency/case-studies") return "caseStudies";
  if (path === "/agency/blog") return "blog";
  if (/^\/agency\/blog\/topics\/[^/]+$/.test(path)) return "blogHub";
  if (/^\/agency\/blog\/[^/]+$/.test(path)) return "blogPost";
  if (path === "/agency/ad-budget-calculator") return "calculator";
  if (/^\/agency\/[^/]+$/.test(path)) return "service";
  return null;
}
