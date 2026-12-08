/**
 * Single source of truth for the agency services: prices, packages, proof, FAQ,
 * process and trust numbers.
 *
 * Rules:
 *  - This file imports nothing from the app, so any other data file may import it.
 *  - A price is written ONCE, here. Everything else (homepage tiles, /agency,
 *    /agency/services, /agency/pricing, service pages) formats it with
 *    `priceLabel`. Never type "KES 40,000" into a component again.
 *  - Only facts already published on the site go in. Anything unknown is `null`
 *    with a `TODO` comment, and is listed in PROGRESS.md.
 */

export const CALENDLY_URL = "https://calendly.com/joemaish084/30min";

/* -------------------------------------------------------------------------- */
/* Prices                                                                      */
/* -------------------------------------------------------------------------- */

export type PriceUnit = "month" | "project" | "session";

export type Price =
  /** A KES fee. `from` adds the "From" qualifier. */
  | { kes: number; unit?: PriceUnit; from?: boolean }
  /** Not a number: "Quoted for your scope", "Free for now". */
  | { label: string };

const UNIT_SHORT: Record<PriceUnit, string> = { month: "mo", project: "project", session: "session" };

/** 40000 -> "40,000". Manual, so server and browser always print the same thing. */
export function formatKes(amount: number): string {
  return String(amount).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

/**
 * "From KES 40,000/month". This is the form `localizePrice` and the `PriceTag`
 * parser expect. `short` gives the compact table form: "from KES 40,000/mo".
 */
export function priceLabel(price: Price, opts: { short?: boolean } = {}): string {
  if ("label" in price) return price.label;
  const unit = price.unit ? `/${opts.short ? UNIT_SHORT[price.unit] : price.unit}` : "";
  const lead = price.from ? (opts.short ? "from " : "From ") : "";
  return `${lead}KES ${formatKes(price.kes)}${unit}`;
}

/* -------------------------------------------------------------------------- */
/* Services                                                                    */
/* -------------------------------------------------------------------------- */

export type ServiceCategory = "paid" | "seo" | "social" | "stores";

export interface ServiceProof {
  /** One short line, shown on the tile. */
  line: string;
  /** `caseStudies.ts` id or blog slug this figure comes from. */
  source: string;
}

export interface Service {
  /** Pricing-table row key. The page anchor is `service-${slug}`. Do not rename. */
  slug: string;
  /** Name used on the pricing table and the brief form. */
  name: string;
  /** Short name for a bento tile. */
  tileName: string;
  /** Any of these may match a filter chip. */
  categories: ServiceCategory[];
  /** Outcome line. Restates copy already on the site. */
  outcome: string;
  /**
   * Bento headline in the buyer's own words: the problem they arrive with.
   * Wrap the stinger in *asterisks*; it renders in the accent colour.
   * Wording came from a simulated buyer panel (founder/panel), not real quotes.
   */
  hook?: string;
  /** Who it is for. `null` = TODO(joseph): no published line exists. */
  whoFor: string | null;
  price: Price;
  /** Scope line for the pricing table. */
  scope: string;
  /** The service's own page. `null` = no page yet. */
  pagePath: string | null;
  /** One verified proof line. `null` = TODO(joseph): nothing published for this service. */
  proof: ServiceProof | null;
  /** Alt text for the service's photo in public/media/agency. */
  imageAlt: string;
  /** Where the tile CTA goes when `pagePath` is null. */
  fallbackPath: string;
  cta: string;
  /** In the bento grid, or only in the "also available" row and the pricing table. */
  bento: boolean;
  /** Shown in the pricing-table "single services" list. */
  inPricingTable: boolean;
}

export const services: Service[] = [
  {
    slug: "meta-ads",
    name: "Meta Ads Management",
    tileName: "Meta Ads",
    categories: ["paid"],
    outcome: "Create demand with better creative, sharper targeting, and continuous testing.",
    hook: "Boosting posts, getting likes, *still no orders?*",
    whoFor: "Consumer brands, beauty and aesthetics, restaurants, e-commerce and local businesses",
    price: { kes: 40000, unit: "month", from: true },
    scope: "Campaign strategy and setup, Audience research, Creative direction, Weekly optimization, Monthly reporting",
    pagePath: "/agency/meta-ads-management",
    // Published case study. Client not named. Brief question Q1: show it on the tile.
    proof: { line: "KES 5.33M in sales tracked to the ads: KES 41 back for every KES 1 spent (client kept private)", source: "meta-ads-turnaround" },
    imageAlt: "Laptop showing a bar chart and a rising trend line beside printed reports", // Pexels 5466250
    fallbackPath: "/agency/meta-ads-management",
    cta: "Explore Meta Ads",
    bento: true,
    inPricingTable: true,
  },
  {
    slug: "google-ads",
    name: "Google Ads Management",
    tileName: "Google Ads",
    categories: ["paid"],
    outcome: "Capture demand when people are already searching for what you sell.",
    hook: "People are searching for you *right now.* Do they find you?",
    whoFor: "Service businesses, professional practices, repairs and local services, and B2B companies",
    price: { kes: 45000, unit: "month", from: true },
    scope: "Search, Display and YouTube campaigns, Keyword research and strategy, Bid management, Conversion tracking, Monthly reporting",
    pagePath: "/agency/google-ads-management",
    proof: { line: "KES 1.94M in sales tracked to the ads: KES 15 back for every KES 1 spent (client kept private)", source: "google-ads-launch" },
    imageAlt: "Person using Google Search on a laptop", // Pexels 7350921
    fallbackPath: "/agency/google-ads-management",
    cta: "Explore Google Ads",
    bento: true,
    inPricingTable: true,
  },
  {
    slug: "tiktok-ads",
    name: "TikTok Ads Management",
    tileName: "TikTok Ads",
    categories: ["paid", "social"],
    // TikTok has no outcome line of its own on the site; this restates its feature list.
    outcome: "Short-form video campaigns with creative direction, audience targeting and weekly optimization.",
    hook: "Your customers are on TikTok. *Your ads aren't.*",
    whoFor: null, // TODO(joseph): who is TikTok Ads for? Nothing published.
    price: { kes: 40000, unit: "month", from: true },
    scope: "Campaign strategy, Creative direction, Audience targeting, Weekly optimization, Performance reporting",
    pagePath: null, // No TikTok service page exists yet.
    proof: { line: "4M TikTok video views across a full year of social content", source: "social-media-2025" },
    imageAlt: "Creator recording with a phone and a ring light", // Pexels 6954092
    fallbackPath: "/agency/contact#brief",
    cta: "Discuss TikTok Ads",
    bento: true,
    inPricingTable: true,
  },
  {
    slug: "seo-optimization",
    name: "SEO Optimization",
    tileName: "SEO",
    categories: ["seo"],
    outcome: "Build long-term visibility for the searches your customers make.",
    hook: "Show up when they Google it, *without paying per click.*",
    whoFor: "Businesses that want leads that do not stop when the ad budget does",
    price: { kes: 45000, unit: "month", from: true },
    scope: "On-page, technical and local SEO.",
    pagePath: "/agency/seo-services-nairobi",
    proof: { line: "Search rankings improved from position 20 to 14, then 9 (Beauty Square Kenya)", source: "seo-services-nairobi" },
    imageAlt: "Laptop displaying website performance charts beside a desk lamp", // Pexels 6120209
    fallbackPath: "/agency/seo-services-nairobi",
    cta: "Learn about SEO",
    bento: true,
    inPricingTable: true,
  },
  {
    slug: "social-media-management",
    name: "Social Media Management",
    tileName: "Social Media",
    categories: ["social"],
    outcome: "Create a consistent presence with content people actually stop to notice.",
    hook: "Posting every day, but *nobody DMs to buy?*",
    whoFor: "Brands getting reach but few enquiries from social",
    price: { kes: 40000, unit: "month", from: true },
    scope: "Content, scheduling and community management.",
    pagePath: "/agency/social-media-management",
    proof: { line: "336 pieces of content and 4M TikTok video views in one year", source: "social-media-2025" },
    imageAlt: "Smartphone displaying an Instagram post", // Pexels 15525898
    fallbackPath: "/agency/social-media-management",
    cta: "Learn about social media",
    bento: true,
    inPricingTable: true,
  },
  {
    slug: "lead-generation",
    name: "Lead Generation",
    tileName: "Lead Generation",
    categories: ["paid"],
    outcome: "Campaigns, landing pages and lead tracking that turn clicks into enquiries.",
    hook: "Plenty of clicks, *hardly any enquiries?*",
    whoFor: "Businesses getting clicks and impressions but few real enquiries",
    price: { kes: 50000, unit: "month", from: true },
    scope: "Landing pages and campaign management across two platforms. Your team follows up with the leads.",
    pagePath: "/agency/lead-generation",
    proof: { line: "10x increase in qualified leads in 6 months (Convey Communications)", source: "convey-communications-case-study-10x-leads" },
    imageAlt: "Person taking a phone call at a desk with an open laptop", // Pexels 7643724
    fallbackPath: "/agency/lead-generation",
    cta: "Explore lead generation",
    bento: true,
    // Not in the pricing table today: it has its own note under the table.
    inPricingTable: false,
  },
  {
    slug: "shopify-services",
    name: "Shopify Store Services",
    tileName: "Shopify Stores",
    categories: ["stores"],
    outcome: "Store creation and migration per project; management scoped monthly.",
    hook: "Selling in the DMs? *Give them a checkout.*",
    whoFor: "Businesses launching a first online store, moving from WooCommerce, or improving an existing Shopify store",
    price: { label: "Quoted for your scope" },
    scope: "Store creation and migration per project; management scoped monthly. Shopify and third-party costs are separate.",
    pagePath: "/agency/shopify-services",
    proof: null, // TODO(joseph): the live Babyshop Dansar store is the proof; no figure is published.
    imageAlt: "Online storefront editor open on a laptop", // Pexels 17485350
    fallbackPath: "/agency/shopify-services",
    cta: "Explore Shopify services",
    bento: true,
    inPricingTable: true,
  },
  {
    slug: "digital-marketing-audit",
    name: "Digital Marketing Audit",
    tileName: "Free Audit",
    categories: ["seo"],
    outcome: "I go through your ads and pages myself and show you what is wasting money. Written findings in 1-2 days, nothing to sign up for.",
    hook: "Paying for marketing and *not sure it's working?*",
    whoFor: "Businesses paying for marketing and unsure what they are getting",
    price: { label: "Free for now" },
    scope: "Performance review, with findings in a written report or call within 1-2 days.",
    pagePath: "/agency/digital-marketing-audit",
    proof: null,
    imageAlt: "Magnifying glass over a printed report with charts", // Pexels 7947749
    fallbackPath: "/agency/digital-marketing-audit",
    cta: "Get the free audit",
    bento: true,
    inPricingTable: true,
  },
  {
    slug: "content-strategy",
    name: "Content Strategy",
    tileName: "Content strategy",
    categories: ["social"],
    outcome: "Develop campaign messages, visuals, and video ideas that give ads something worth clicking.",
    whoFor: "Campaigns that need stronger messages, visuals, and video",
    price: { kes: 45000, unit: "month", from: true },
    scope: "Editorial calendars and content plans.",
    pagePath: null,
    proof: null,
    imageAlt: "Open planner with Content Strategy written on the page", // Pexels 15635240
    fallbackPath: "/work/design",
    cta: "See creative work",
    bento: false,
    inPricingTable: true,
  },
  {
    slug: "video-production",
    name: "Video Production",
    tileName: "Video production",
    categories: ["social"],
    outcome: "Short-form ads and brand videos.",
    whoFor: null, // TODO(joseph)
    price: { kes: 40000, unit: "project", from: true },
    scope: "Short-form ads and brand videos.",
    pagePath: null,
    proof: null,
    imageAlt: "Video camera mounted on a tripod in a production studio", // Pexels 7709678
    fallbackPath: "/agency/contact#brief",
    cta: "Discuss a video",
    bento: false,
    inPricingTable: true,
  },
  {
    slug: "brand-strategy",
    name: "Brand Strategy",
    tileName: "Brand strategy",
    categories: ["social"],
    outcome: "Positioning, messaging and identity.",
    whoFor: null, // TODO(joseph)
    price: { kes: 60000, from: true },
    scope: "Positioning, messaging and identity.",
    pagePath: null,
    proof: null,
    imageAlt: "Team discussing ideas on a wall covered with sticky notes", // Pexels 39219951
    fallbackPath: "/agency/contact#brief",
    cta: "Discuss brand strategy",
    bento: false,
    inPricingTable: true,
  },
  {
    slug: "graphic-design",
    name: "Graphic Design",
    tileName: "Graphic design",
    categories: ["social"],
    outcome: "Social graphics, ads and collateral.",
    whoFor: null, // TODO(joseph)
    price: { kes: 40000, unit: "month", from: true },
    scope: "Social graphics, ads and collateral.",
    pagePath: null,
    proof: null,
    imageAlt: "Color swatches and a printed design spread on a desk", // Pexels 38840594
    fallbackPath: "/work/design",
    cta: "See design work",
    bento: false,
    inPricingTable: true,
  },
  {
    slug: "strategy-consultation",
    name: "Strategy Consultation",
    tileName: "Strategy consultation",
    categories: ["seo"],
    outcome: "One-on-one advisory session.",
    whoFor: null, // TODO(joseph)
    price: { kes: 40000, unit: "session" },
    scope: "One-on-one advisory session.",
    pagePath: null,
    proof: null,
    imageAlt: "Colleagues discussing work around a laptop", // Pexels 7652054
    fallbackPath: "/agency/contact#brief",
    cta: "Book a session",
    bento: false,
    inPricingTable: true,
  },
];

export const getService = (slug: string): Service => {
  const found = services.find((s) => s.slug === slug);
  if (!found) throw new Error(`Unknown service slug: ${slug}`);
  return found;
};

/** The "From KES 40,000/month" string for a service. */
export const servicePrice = (slug: string, opts?: { short?: boolean }): string =>
  priceLabel(getService(slug).price, opts);

/** The bare KES amount, for sentences like "starts at KSh 50,000". Throws for unpriced services. */
export const serviceFeeKes = (slug: string): number => {
  const price = getService(slug).price;
  if (!("kes" in price)) throw new Error(`Service has no KES fee: ${slug}`);
  return price.kes;
};

/** Anchor id on /agency/services. /agency/pricing and legacy links point at these. */
export const serviceAnchorId = (slug: string): string => `service-${slug}`;

/** Where a tile or table row should send the visitor. */
export const serviceHref = (s: Service): string => s.pagePath ?? s.fallbackPath;

/** Tile order in the bento grid: the two lead services first, the free audit last. */
const BENTO_ORDER = [
  "meta-ads", "google-ads", "seo-optimization", "social-media-management",
  "tiktok-ads", "lead-generation", "shopify-services", "digital-marketing-audit",
];
export const bentoServices = services
  .filter((s) => s.bento)
  .sort((a, b) => BENTO_ORDER.indexOf(a.slug) - BENTO_ORDER.indexOf(b.slug));
export const alsoAvailableServices = services.filter((s) => !s.bento);

export const serviceFilters: { key: ServiceCategory | "all"; label: string }[] = [
  { key: "all", label: "All" },
  { key: "paid", label: "Paid ads" },
  { key: "seo", label: "SEO" },
  { key: "social", label: "Social" },
  { key: "stores", label: "Stores" },
];

/** Services matching a filter chip. "all" returns the list unchanged. */
export const filterServices = (list: Service[], key: ServiceCategory | "all"): Service[] =>
  key === "all" ? list : list.filter((s) => s.categories.includes(key));

/* -------------------------------------------------------------------------- */
/* Retainer packages                                                           */
/* -------------------------------------------------------------------------- */

export interface RetainerPackage {
  /** Also the `?service=` value on the brief form, lower-cased. */
  name: "STARTER" | "GROWTH" | "SCALE";
  label: string;
  highlight?: boolean;
  price: Extract<Price, { kes: number }>;
  note: string;
  intlNote: string;
  features: string[];
}

export const retainerPackages: RetainerPackage[] = [
  {
    name: "STARTER",
    label: "For small businesses",
    price: { kes: 40000, unit: "month", from: true },
    note: "Ad spend under KES 50,000/month",
    intlNote: "Ad spend from $1,500/month",
    features: ["1 platform managed", "Campaign setup and strategy", "Audience research", "Monthly reporting", "Email support"],
  },
  {
    name: "GROWTH",
    label: "Most popular",
    highlight: true,
    price: { kes: 70000, unit: "month", from: true },
    note: "Ad spend KES 50,000 - 200,000/month",
    intlNote: "Ad spend $3,000 - $8,000/month",
    features: ["2 platforms managed", "Full campaign management", "Creative direction", "Weekly optimization", "Bi-weekly reporting", "WhatsApp support"],
  },
  {
    name: "SCALE",
    label: "For established brands",
    price: { kes: 120000, unit: "month", from: true },
    note: "Ad spend KES 200,000+/month",
    intlNote: "Ad spend $8,000+/month",
    features: ["All platforms managed", "Full performance marketing", "Dedicated strategy sessions", "Daily monitoring", "Weekly reporting", "Priority WhatsApp support", "Quarterly strategy review"],
  },
];

/** Every value restates a line from the package's own feature list or note. Order matches `retainerPackages`. */
export const packageComparison: { label: string; values: string[]; intlValues?: string[] }[] = [
  { label: "Monthly ad spend", values: ["Under KES 50,000", "KES 50,000 – 200,000", "KES 200,000+"], intlValues: ["From $1,500", "$3,000 – $8,000", "$8,000+"] },
  { label: "Platforms managed", values: ["1", "2", "All"] },
  { label: "Reporting", values: ["Monthly", "Bi-weekly", "Weekly"] },
  { label: "Support", values: ["Email", "WhatsApp", "Priority WhatsApp"] },
];

export const packageFeeNote = "Management fee only. Advertising spend is paid directly to Google or Meta.";

export const getPackage = (name: RetainerPackage["name"]): RetainerPackage => {
  const found = retainerPackages.find((p) => p.name === name);
  if (!found) throw new Error(`Unknown package: ${name}`);
  return found;
};

/** The bare monthly KES fee for a package, for prose such as "starts at KES 40,000". */
export const packageFeeKes = (name: RetainerPackage["name"]): number => {
  const price = getPackage(name).price;
  if (!("kes" in price)) throw new Error(`Package has no KES fee: ${name}`);
  return price.kes;
};

/* -------------------------------------------------------------------------- */
/* Trust numbers and proof                                                     */
/* -------------------------------------------------------------------------- */

export interface TrustNumber {
  value: number;
  prefix: string;
  suffix: string;
  label: string;
}

export const trustNumbers: TrustNumber[] = [
  { value: 2, prefix: "KES ", suffix: "M+", label: "Ad budgets managed" },
  { value: 20, prefix: "", suffix: "+", label: "Campaigns launched" },
  { value: 3, prefix: "", suffix: "+", label: "Years experience" },
];

export interface ProofItem {
  id: string;
  /** `null` = client is not named on the site. Keep it that way. */
  client: string | null;
  period: string | null;
  goal: string;
  /** `null` = no published description. The card leaves the row out; never fill it in. */
  whatWasDone: string | null;
  /** Headline result, exactly as published. */
  result: string;
  /** Figures for the results strip. */
  stats: { value: string; label: string }[];
  /** Where the wording was copied from. */
  source: string;
  /** Link to the full write-up. */
  readMore: string;
  /** Results screenshot slot, supplied in Step 5. */
  imageSlot: ProofImageSlot | null;
}

/** Results screenshots for the case study cards (16:9). Drop `<slot>.webp` in `src/assets/services/`. */
export type ProofImageSlot = "proof-case-1" | "proof-case-2" | "proof-case-3";

export const proofItems: ProofItem[] = [
  {
    id: "google-ads-launch",
    client: null,
    period: "Aug to Oct 2026",
    goal: "The business had never run Google Ads.",
    whatWasDone: "Launched Search ads first, then Shopping ads, and tracked every order back to the campaign that drove it.",
    result: "KES 1.94M tracked revenue at 15.5x return on ad spend.",
    stats: [
      { value: "KES 1.94M", label: "Tracked revenue" },
      { value: "15.5x", label: "Return on ad spend" },
      { value: "339", label: "Tracked orders" },
    ],
    source: "src/data/caseStudies.ts#google-ads-launch",
    readMore: "/agency/case-studies#google-ads-launch",
    imageSlot: null,
  },
  {
    id: "meta-ads-turnaround",
    client: null,
    period: "Jul to Oct 2026",
    goal: "A Nairobi beauty retailer was running Meta ads with no conversion tracking and no campaign structure.",
    whatWasDone: "Rebuilt the account around tracked, offer-specific sales campaigns.",
    result: "KES 5.33M revenue attributed by Meta at 41.3x return on ad spend.",
    stats: [
      { value: "KES 5.33M", label: "Revenue attributed by Meta" },
      { value: "41.3x", label: "Return on ad spend" },
      { value: "953", label: "Tracked purchases" },
    ],
    source: "src/data/caseStudies.ts#meta-ads-turnaround",
    readMore: "/agency/case-studies#meta-ads-turnaround",
    imageSlot: "proof-case-3",
  },
  {
    id: "convey-communications",
    client: "Convey Communications",
    period: "6 months",
    goal: "Low organic reach and stagnant lead flow across digital channels.",
    // From the blog post's meta description.
    whatWasDone: "Combined Meta Ads, TikTok strategy and content production.",
    result: "10x increase in qualified leads and 300%+ engagement growth across Instagram and TikTok in 6 months.",
    stats: [
      { value: "10x", label: "Qualified leads" },
      { value: "300%+", label: "Engagement growth" },
    ],
    source: "src/data/servicePages.ts (digital-marketing-kenya, lead-generation)",
    readMore: "/agency/blog/convey-communications-case-study-10x-leads",
    imageSlot: "proof-case-2",
  },
  {
    id: "iclear-kenya",
    client: "iClear Kenya",
    period: null, // TODO(joseph): no period is published for this figure.
    goal: "Limited brand awareness in a saturated FMCG market.",
    whatWasDone: null, // TODO(joseph): no published description of the work beyond the result.
    result: "KES 1.2M+ ad spend managed at 4.2x ROAS, with 180% follower growth.",
    stats: [
      { value: "4.2x", label: "ROAS" },
      { value: "KES 1.2M+", label: "Ad spend managed" },
      { value: "180%", label: "Follower growth" },
    ],
    source: "src/data/servicePages.ts (meta-ads-management)",
    readMore: "/agency/blog/how-i-landed-national-press-coverage-for-iclear",
    imageSlot: "proof-case-1",
  },
  {
    id: "nyeri-county",
    client: null, // The write-up does not name the client. Do not assume one.
    period: null, // TODO(joseph): the write-up is dated Sep 2026; the campaign period is not published.
    goal: "Reach a hyper-local audience on a limited budget.",
    whatWasDone: "A hyper-local video production and Meta Ads strategy.",
    result: "Over 500,000 views and 22 community events filled to capacity.",
    stats: [
      { value: "500K+", label: "Views" },
      { value: "22", label: "Events filled to capacity" },
    ],
    source: "src/data/blogSummaries.ts (nyeri-county-campaign-hyper-local-marketing)",
    readMore: "/agency/blog/nyeri-county-campaign-hyper-local-marketing",
    imageSlot: null,
  },
];

/** Shown when a result is a single campaign, not a promise. Already used on the services page. */
export const proofDisclaimer = "Results are specific to each campaign.";

/** The three case study cards on /agency/services, in order. iClear and Convey are named in the plan. */
export const proofCardIds = ["iclear-kenya", "convey-communications", "meta-ads-turnaround"] as const;

export const getProofItem = (id: string): ProofItem => {
  const item = proofItems.find((p) => p.id === id);
  if (!item) throw new Error(`Unknown proof item: ${id}`);
  return item;
};

export interface ResultStat {
  value: number;
  decimals: number;
  suffix: string;
  label: string;
  /** `proofItems` id the figure comes from. */
  proofId: string;
}

/**
 * The results strip. Each figure is one stat copied from a proof item; the test
 * checks that `formatResultStat` matches a published stat so none can drift.
 */
export const resultsStrip: ResultStat[] = [
  { value: 41.3, decimals: 1, suffix: "x", label: "Return on ad spend, Meta Ads", proofId: "meta-ads-turnaround" },
  { value: 15.5, decimals: 1, suffix: "x", label: "Return on ad spend, Google Ads", proofId: "google-ads-launch" },
  { value: 4.2, decimals: 1, suffix: "x", label: "ROAS on KES 1.2M+ ad spend, iClear Kenya", proofId: "iclear-kenya" },
  { value: 10, decimals: 0, suffix: "x", label: "More qualified leads in 6 months, Convey", proofId: "convey-communications" },
];

export const formatResultStat = (s: ResultStat): string => `${s.value.toFixed(s.decimals)}${s.suffix}`;

/* -------------------------------------------------------------------------- */
/* Process                                                                     */
/* -------------------------------------------------------------------------- */

/** The commercial onboarding steps: call, proposal, deposit, launch, report. */
export const onboardingSteps = [
  { title: "Free Strategy Call", desc: "Free 30-minute call to understand your brand, goals and budget." },
  { title: "Custom Proposal", desc: "I send a tailored proposal within 24 hours — services, pricing and timeline." },
  { title: "Agreement & Deposit", desc: "We agree on terms. 50% deposit paid via M-Pesa to kick things off." },
  { title: "We Launch", desc: "Campaigns go live. You get access to your client portal for real-time updates." },
  { title: "Report & Grow", desc: "Weekly updates and monthly reports. We optimize, scale and keep growing." },
];

/* -------------------------------------------------------------------------- */
/* FAQ                                                                         */
/* -------------------------------------------------------------------------- */

export interface Faq {
  q: string;
  a: string;
}

/** The six agency FAQs shown on /agency/pricing. The services page reuses them in Step 8. */
export const agencyFaqs: Faq[] = [
  { q: "Do you require long-term contracts?", a: "No lock-in contracts. I work on monthly retainers with 30-day notice to end services. I believe in earning your business every month." },
  { q: "How quickly can we get started?", a: "After the strategy call and proposal acceptance — we can launch within 3-5 business days." },
  { q: "Do I provide the ad budget separately?", a: "Yes. My fee covers management only. Ad spend goes directly to Meta/Google/TikTok. This keeps everything transparent." },
  { q: "What reports will I receive?", a: "Weekly performance updates via WhatsApp and detailed monthly reports delivered to your email and client portal." },
  { q: "Can I see my campaign performance anytime?", a: "Yes — your client portal gives you 24/7 access to your campaign status, reports and files." },
  { q: "What does founder-led mean for my business?", a: "Direct access to the person doing the work — not an account manager passing messages. Faster decisions, personal attention, better results." },
];
