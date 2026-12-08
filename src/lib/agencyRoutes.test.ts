import { describe, expect, it } from "vitest";
import { agencyRoute } from "./agencyRoutes";

describe("agencyRoute", () => {
  it.each([
    ["/", "home"],
    ["/agency/overview", "pages"],
    ["/agency/services", "pages"],
    ["/agency/pricing", "pages"],
    ["/agency/contact", "pages"],
    ["/agency/results", "results"],
    ["/agency/case-studies", "caseStudies"],
    ["/agency/blog", "blog"],
    ["/agency/blog/", "blog"],
    ["/agency/blog/topics/meta-ads", "blogHub"],
    ["/agency/blog/some-article", "blogPost"],
    ["/agency/ad-budget-calculator", "calculator"],
    ["/agency/meta-ads-management", "service"],
  ])("maps %s to %s", (path, view) => {
    expect(agencyRoute(path)).toBe(view);
  });

  it.each(["/portfolio", "/work/design", "/free-ads-check-up", "/hub", "/portal", "/agency/a/b"])(
    "leaves %s alone",
    (path) => expect(agencyRoute(path)).toBeNull(),
  );

  // These redirect elsewhere, so there is no agency page to slide in.
  it("leaves redirecting addresses alone", () => {
    expect(agencyRoute("/agency")).toBeNull();
    expect(agencyRoute("/", "#contact")).toBeNull();
  });

  it("keeps anchors that live on the agency home", () => {
    expect(agencyRoute("/", "#audit")).toBe("home");
  });
});
