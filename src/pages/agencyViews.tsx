import { agencyRoute, type AgencyRoute } from "@/lib/agencyRoutes";
import { preloadableView } from "./preloadableView";
import { preloadPrimaryView } from "./primaryViews";

const pages = preloadableView(() => import("./Agency"));
const results = preloadableView(() => import("./AgencyResults"));
const caseStudies = preloadableView(() => import("./AgencyCaseStudies"));
const blog = preloadableView(() => import("./AgencyBlog"));
const blogHub = preloadableView(() => import("./AgencyBlogHub"));
const blogPost = preloadableView(() => import("./AgencyBlogPost"));
const service = preloadableView(() => import("./AgencyService"));
const calculator = preloadableView(() => import("./AgencyCalculator"));

export const Agency = pages.View;
export const AgencyResults = results.View;
export const AgencyCaseStudies = caseStudies.View;
export const AgencyBlog = blog.View;
export const AgencyBlogHub = blogHub.View;
export const AgencyBlogPost = blogPost.View;
export const AgencyService = service.View;
export const AgencyCalculator = calculator.View;

const loaders: Record<AgencyRoute, () => Promise<unknown>> = {
  home: () => preloadPrimaryView("/"),
  pages: pages.preload,
  results: results.preload,
  caseStudies: caseStudies.preload,
  blog: blog.preload,
  blogHub: blogHub.preload,
  blogPost: blogPost.preload,
  service: service.preload,
  calculator: calculator.preload,
};

/** Downloads the page behind an agency address. Returns null for any other address. */
// eslint-disable-next-line react-refresh/only-export-components
export function preloadAgencyRoute(pathname: string, hash = "") {
  const route = agencyRoute(pathname, hash);
  return route ? loaders[route]() : null;
}
