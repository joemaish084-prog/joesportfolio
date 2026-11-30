import { useEffect } from "react";
import { flushSync } from "react-dom";
import { useNavigate } from "react-router-dom";
import { agencyRoute } from "@/lib/agencyRoutes";
import { preloadAgencyRoute } from "@/pages/agencyViews";
import "./page-transition.css";

const ACTIVE = "data-page-transition";

/**
 * Slides between agency pages, after Animate UI's "slide" page transition
 * (https://animate-ui.com/docs/primitives/animate-ui/page-transition). Theirs
 * needs React 19.3, so this uses the browser's View Transitions API directly.
 *
 * Only plain clicks on links from one agency page to another are taken over.
 * Everything else, including the back button, reduced motion and browsers
 * without view transitions, is left to the router.
 */
export function AgencyPageTransition() {
  const navigate = useNavigate();

  useEffect(() => {
    let intent = 0;
    let running: ReturnType<Document["startViewTransition"]> | undefined;
    const cancel = () => { intent++; };

    const onClick = (event: MouseEvent) => {
      // Any newer click wins over a page that is still downloading.
      cancel();
      if (!document.startViewTransition || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>("a[href]") : null;
      if (!link || (link.target && link.target !== "_self") || link.hasAttribute("download")) return;
      const to = new URL(link.href);
      const from = window.location.pathname;
      // Same-page anchors are scrolling, not a change of page.
      if (to.origin !== window.location.origin || to.pathname === from || !agencyRoute(from)) return;
      const loading = preloadAgencyRoute(to.pathname, to.hash);
      if (!loading) return;
      // The router's own link handler sees this and stands down.
      event.preventDefault();
      const current = intent;
      const href = `${to.pathname}${to.search}${to.hash}`;
      const stale = () => current !== intent || window.location.pathname !== from;

      loading.then(() => {
        if (stale()) return;
        // Set before the old page is captured so the CSS applies to both snapshots.
        document.documentElement.setAttribute(ACTIVE, "");
        const transition = document.startViewTransition(() => {
          if (stale()) return;
          flushSync(() => navigate(href));
          // Overrides the site's smooth scrolling, so the new page slides in from its top.
          if (!to.hash) window.scrollTo({ top: 0, behavior: "instant" });
        });
        running = transition;
        // A skipped transition rejects `ready`; the page has still changed.
        transition.ready.catch(() => {});
        void transition.finished.finally(() => {
          if (running === transition) document.documentElement.removeAttribute(ACTIVE);
        });
      }, () => {
        // The download failed: let the router try and surface any error.
        if (!stale()) navigate(href);
      });
    };

    // Capture phase, so this runs before React Router's own click handler.
    document.addEventListener("click", onClick, true);
    window.addEventListener("popstate", cancel);
    return () => {
      cancel();
      document.removeEventListener("click", onClick, true);
      window.removeEventListener("popstate", cancel);
    };
  }, [navigate]);

  return null;
}
