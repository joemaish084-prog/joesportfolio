import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { afterEach, describe, expect, it, vi } from "vitest";
import { grantAnalyticsConsent } from "./analytics";
import { track } from "./track";

const html = readFileSync("index.html", "utf8");
const bootstrap = html.split("<!-- Agency GA4 Google tag.")[1].match(/<script>([\s\S]*?)<\/script>/)![1];
const id = "G-X86CZEY9GV";
const clarityTag = "https://www.clarity.ms/tag/znu7fb8a6u";
const origin = "https://www.josephmaina.co.ke";

function setup(pathname = "/agency", consent = "denied") {
  const appendChild = vi.fn();
  const gtag = vi.fn();
  const scheduled: (() => void)[] = [];
  const listeners: Record<string, (event?: { stopImmediatePropagation: () => void }) => void> = {};
  const location = {
    pathname,
    origin,
    get href() { return `${origin}${this.pathname}`; },
    assign: vi.fn(),
    replace: vi.fn(),
    reload: vi.fn(),
  };
  const browser: Record<string, unknown> = {
    location,
    addEventListener: (event: string, callback: typeof listeners[string]) => { listeners[event] = callback; },
  };
  const history = Object.fromEntries(["pushState", "replaceState"].map(method => [method,
    (_state: unknown, _title: string, url: string) => { location.pathname = new URL(url, origin).pathname; },
  ]));
  runInNewContext(bootstrap, {
    window: browser, history, c: consent, gtag, Date, URL,
    afterInitialRender: (callback: () => void) => scheduled.push(callback),
    document: { createElement: () => ({}), head: { appendChild } },
  });
  const load = browser.loadGoogleAnalytics as () => void;
  const loadClarity = browser.loadMicrosoftClarity as () => void;
  const scripts = () => appendChild.mock.calls.map(([script]) => script.src);
  return { browser, history, listeners, location, load, loadClarity, gtag, appendChild, scripts, flush: () => scheduled.splice(0).forEach(callback => callback()) };
}

afterEach(() => vi.unstubAllGlobals());

describe("agency Google tag bootstrap", () => {
  it("waits for consent, configures once and loads only one Google tag", () => {
    const app = setup();
    app.load();
    app.flush();
    expect(app.gtag).not.toHaveBeenCalled();
    expect(app.appendChild).not.toHaveBeenCalled();
    app.browser.analyticsConsentGranted = true;
    app.load();
    app.load();
    app.history.pushState(null, "", "/agency/pricing");
    app.flush();
    expect(app.gtag.mock.calls.filter(call => call[0] === "config")).toEqual([["config", id, { send_page_view: true }]]);
    expect(app.scripts().filter(src => src.includes("googletagmanager.com"))).toEqual([`https://www.googletagmanager.com/gtag/js?id=${id}`]);
    expect(html).not.toContain("GTM-K789XFXX");
  });

  it.each(["/hub", "/hub/clients/123", "/portal", "/portal/projects", "/admin"])("does not initialize on private route %s", pathname => {
    const app = setup(pathname, "granted");
    app.load();
    app.flush();
    expect(app.browser[`ga-disable-${id}`]).toBe(true);
    expect(app.gtag).not.toHaveBeenCalled();
    expect(app.appendChild).not.toHaveBeenCalled();
    app.history.pushState(null, "", "/agency");
    app.flush();
    expect(app.browser[`ga-disable-${id}`]).toBe(false);
    expect(app.appendChild).toHaveBeenCalledOnce();
  });

  it("suppresses private SPA visits and restores public collection without reconfiguring", () => {
    const app = setup("/agency", "granted");
    app.load();
    app.history.pushState(null, "", "/portal/client");
    expect(app.browser[`ga-disable-${id}`]).toBe(true);
    app.history.replaceState(null, "", "/agency/results");
    expect(app.browser[`ga-disable-${id}`]).toBe(false);
    app.location.pathname = "/hub";
    app.listeners.popstate();
    expect(app.browser[`ga-disable-${id}`]).toBe(true);
    expect(app.gtag.mock.calls.filter(call => call[0] === "config")).toHaveLength(1);
  });
});

describe("Microsoft Clarity bootstrap", () => {
  it("loads a single tag after acceptance and queues Microsoft's analytics consent signal", () => {
    const app = setup();
    app.loadClarity();
    app.flush();
    expect(app.scripts()).not.toContain(clarityTag);
    vi.stubGlobal("window", app.browser);
    grantAnalyticsConsent();
    app.loadClarity();
    app.flush();
    expect(app.scripts().filter(src => src === clarityTag)).toEqual([clarityTag]);
    const { q } = app.browser.clarity as { q: ArrayLike<unknown>[] };
    expect(Array.from(q[0])).toEqual(["consentv2", { analytics_Storage: "granted", ad_Storage: "denied" }]);
  });

  it.each(["/hub/clients", "/portal", "/ADMIN", "/%68ub"])("keeps Clarity out of a document opened at %s", pathname => {
    const app = setup(pathname, "granted");
    app.flush();
    app.history.pushState(null, "", "/");
    app.flush();
    expect(app.scripts()).not.toContain(clarityTag);
  });

  it("checks the current route again before inserting the deferred tag", () => {
    const app = setup("/agency", "granted");
    app.history.pushState(null, "", "/hub");
    app.flush();
    expect(app.scripts()).not.toContain(clarityTag);
    app.history.replaceState(null, "", "/agency/pricing");
    app.flush();
    expect(app.scripts()).toContain(clarityTag);
  });

  it("uses full navigation for private routes once the tag is present", () => {
    const app = setup("/agency", "granted");
    app.flush();
    expect(app.scripts()).toContain(clarityTag);
    app.history.pushState(null, "", "/agency/pricing");
    app.history.pushState(null, "", "/portal/login?from=invite");
    expect(app.location.assign).toHaveBeenCalledExactlyOnceWith(`${origin}/portal/login?from=invite`);
    app.history.replaceState(null, "", "/admin");
    expect(app.location.replace).toHaveBeenCalledExactlyOnceWith(`${origin}/admin`);
    expect(app.location.pathname).toBe("/agency/pricing");

    app.location.pathname = "/hub";
    const stopImmediatePropagation = vi.fn();
    app.listeners.popstate({ stopImmediatePropagation });
    expect(stopImmediatePropagation).toHaveBeenCalledOnce();
    expect(app.location.reload).toHaveBeenCalledOnce();
  });
});

describe("agency conversion events", () => {
  it("sends an accepted public conversion to the correct stream", () => {
    const gtag = vi.fn();
    vi.stubGlobal("window", { location: { pathname: "/agency/contact" }, analyticsConsentGranted: true, gtag });
    track("generate_lead", { form_location: "agency_brief" });
    expect(gtag).toHaveBeenCalledExactlyOnceWith("event", "generate_lead", { form_location: "agency_brief", send_to: id });
  });

  it.each([
    [false, "/agency"], [true, "/hub"], [true, "/hub/clients"], [true, "/portal"], [true, "/admin"],
  ])("does not send a GA event with consent=%s on %s", (consent, pathname) => {
    const gtag = vi.fn();
    vi.stubGlobal("window", { location: { pathname }, analyticsConsentGranted: consent, gtag });
    track("generate_lead");
    expect(gtag).not.toHaveBeenCalled();
  });

  it("sends ChatGPT Ads conversions on public pages only", () => {
    const oaiq = vi.fn();
    vi.stubGlobal("window", { location: { pathname: "/agency/contact" }, analyticsConsentGranted: true, oaiq });
    track("generate_lead");
    track("calendly_booked");
    track("whatsapp_click");
    track("some_other_event");
    expect(oaiq.mock.calls).toEqual([
      ["measure", "lead_created", { type: "customer_action" }],
      ["measure", "appointment_scheduled", { type: "customer_action" }],
      ["measure", "custom", { type: "custom" }, { custom_event_name: "whatsapp_click" }],
    ]);
    vi.stubGlobal("window", { location: { pathname: "/hub/crm" }, analyticsConsentGranted: true, oaiq });
    track("generate_lead");
    expect(oaiq).toHaveBeenCalledTimes(3);
  });

  it("does not load the ChatGPT Ads pixel before consent", () => {
    const pixel = html.split("<!-- ChatGPT Ads (OpenAI) Measurement Pixel")[1].match(/<script>([\s\S]*?)<\/script>/)![1];
    const browser: Record<string, unknown> = { location: { pathname: "/agency" } };
    const scheduled: (() => void)[] = [];
    let stored: string | null = null;
    runInNewContext(pixel, {
      window: browser,
      localStorage: { getItem: () => stored },
      afterInitialRender: (callback: () => void) => scheduled.push(callback),
      document: {},
    });
    expect(browser.oaiq).toBeUndefined();
    expect(scheduled).toHaveLength(0);
    stored = "accepted";
    (browser.loadOpenAIPixel as () => void)();
    const queue = (browser.oaiq as unknown as { q: unknown[][] }).q.map(args => Array.from(args));
    expect(queue[0]).toEqual(["init", { pixelId: "Y8ev7YsBCibRAWV2Uwmx1Z" }]);
    expect(queue[1].slice(0, 2)).toEqual(["measure", "page_viewed"]);
    expect(scheduled).toHaveLength(1);
  });

  it("updates consent before starting the Google tag", () => {
    const loadGoogleAnalytics = vi.fn();
    const browser = { dataLayer: [] as unknown[], loadGoogleAnalytics, loadMetaPixel: vi.fn(), analyticsConsentGranted: false };
    vi.stubGlobal("window", browser);
    grantAnalyticsConsent();
    expect(Array.from(browser.dataLayer[0] as ArrayLike<unknown>).slice(0, 2)).toEqual(["consent", "update"]);
    expect(browser.analyticsConsentGranted).toBe(true);
    expect(loadGoogleAnalytics).toHaveBeenCalledOnce();
  });
});
