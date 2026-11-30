import { PORTFOLIO_PATH } from "@/lib/publicViews";
import { preloadableView } from "./preloadableView";

const agency = preloadableView(() => import("./AgencyHome"));
const portfolio = preloadableView(() => import("./Index"));

export const AgencyHomeView = agency.View;
export const PortfolioView = portfolio.View;
// The route components share their cached imports with the view switch.
// eslint-disable-next-line react-refresh/only-export-components
export function preloadPrimaryView(path: "/" | typeof PORTFOLIO_PATH) {
  return path === "/" ? agency.preload() : portfolio.preload();
}
