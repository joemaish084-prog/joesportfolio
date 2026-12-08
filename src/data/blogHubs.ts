import { BarChart3, Building2, ClipboardList, Magnet, MapPin, Share2, ShoppingBag, ShoppingCart, Sparkles, Tag, Target, Video } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { blogSummaries as blogPosts, type BlogSummary as BlogPost } from "@/data/blogSummaries";
import { getServicePageBySlug } from "@/data/servicePages";
import { SHOPIFY_BRIEF, SHOPIFY_PATH, shopifyGuideSlugs } from "@/data/shopify";

export interface HubService {
  name: string;
  price: string;
  blurb: string;
  /** Fallback target used while the dedicated service page is still a draft. */
  href: string;
  /** Slug in servicePages. Once that page is live it becomes the link target. */
  pageSlug?: string;
}

export interface HubCta {
  heading: string;
  body: string;
  label: string;
  href: string;
  external?: boolean;
}

export interface BlogHub {
  slug: string;
  /** Old slugs that should still resolve to this hub (and redirect to `slug`). */
  aliases?: string[];
  name: string;
  icon: LucideIcon;
  /** One line used on hub cards and in the blog index. */
  tagline: string;
  /** Short introduction shown at the top of the hub page. */
  intro: string[];
  /** The most important articles for this topic, in reading order. */
  postSlugs: string[];
  service: HubService;
  cta: HubCta;
  metaTitle: string;
  metaDescription: string;
}

const CALENDLY_URL = "https://calendly.com/joemaish084/30min";

export const blogHubs: BlogHub[] = [
  {
    slug: "shopify",
    name: "Shopify Stores",
    icon: ShoppingBag,
    tagline: "Costs, payments, migration and the work that keeps your store selling.",
    intro: [
      "Planning a Shopify store, moving from WooCommerce, or trying to improve a shop you already have? Start with the practical questions: what the project includes, how customers will pay, and who will manage the store after launch.",
      "These guides are written for businesses in Kenya, with planning advice that also applies to international stores. Read the topic closest to your situation, then send your store link and questions if you want help agreeing the next step.",
    ],
    postSlugs: shopifyGuideSlugs,
    service: {
      name: "Shopify Store Design, Migration & Management",
      price: "Quoted for your scope",
      blurb: "New store creation, WooCommerce migration and monthly storefront support. Shopify subscriptions and third-party costs are separate.",
      href: SHOPIFY_PATH,
      pageSlug: "shopify-services",
    },
    cta: {
      heading: "Have a question about your Shopify store?",
      body: "Share your store link, or tell me what you plan to sell. Include your question about setup, migration, payments or ongoing support so we can discuss the right next step.",
      label: "Ask a Shopify question",
      href: SHOPIFY_BRIEF,
    },
    metaTitle: "Shopify Kenya Guides: Costs, Payments & Migration",
    metaDescription: "Practical Shopify guides for Kenyan businesses: store costs, M-Pesa payments, WooCommerce migration, SEO, monthly management and checkout improvements.",
  },
  {
    slug: "meta-ads",
    name: "Meta Ads",
    icon: Target,
    tagline: "Budgets, creative testing and the mistakes that quietly drain spend.",
    intro: [
      "Facebook and Instagram are still where most Kenyan SMEs get their cheapest reach, and also where most of them waste the most money. The difference is rarely the budget. It is the creative, the structure of the account and how long you let a losing ad run.",
      "These are the pieces I point clients to most often before we launch anything on Meta — what to spend, what to test, and what to stop doing.",
    ],
    postSlugs: [
      "meta-ads-december-costs-kenya",
      "ugc-isnt-a-strategy-media-buyer-saves-money-kenya-2026",
      "meta-ad-library-competitor-ads-kenya-2026",
      "first-meta-ads-test-kes-10000-kenya-2026",
      "when-to-increase-meta-ads-budget-kenya",
      "how-much-should-a-kenyan-sme-spend-on-meta-ads",
      "ad-mistakes-nairobi-smes-keep-making-2026",
      "video-ads-vs-static-ads-kenya-2026",
      "ad-creative-testing-kenyan-brands-2026",
      "google-ads-vs-meta-ads-kenya-2026",
      "meta-advantage-plus-ai-campaigns-kenya-2026",
      "meta-ads-manager-setup-guide-kenya-2026",
      "meta-pixel-conversions-api-setup-kenya-2026",
      "boost-post-vs-ads-manager-kenya-2026",
      "click-to-whatsapp-ads-kenya-2026",
      "meta-retargeting-small-budget-kenya-2026",
      "how-to-read-meta-ads-report-kenya-2026",
      "meta-ads-account-structure-small-budget-kenya-2026",
      "ad-creative-fatigue-signs-kenya-2026",
    ],
    service: {
      name: "Meta Ads Management",
      price: "From KES 40,000/month",
      blurb:
        "Campaign strategy and setup, audience research, creative direction, weekly optimization and monthly reporting.",
      href: "/agency/meta-ads-management",
      pageSlug: "meta-ads-management",
    },
    cta: {
      heading: "Want your Meta account looked at properly?",
      body:
        "Book a free 30-minute call and I'll walk through your current campaigns, spend and creative, and tell you plainly where the money is leaking.",
      label: "Book a Meta Ads Strategy Call",
      href: CALENDLY_URL,
      external: true,
    },
    metaTitle: "Meta Ads for Kenyan Businesses — Guides, Budgets and Creative Testing",
    metaDescription:
      "Everything I've written about running Meta Ads in Kenya: what to spend, which creative converts, how to test, and the mistakes Nairobi SMEs keep repeating.",
  },
  {
    // Not "google-ads": ad blockers hide any element with that id, which made
    // this whole section disappear from the blog page for many visitors.
    slug: "paid-search",
    aliases: ["google-ads"],
    name: "Google Ads & Search",
    icon: BarChart3,
    tagline: "What management actually costs, and when search beats social.",
    intro: [
      "Google Ads works best when someone is already looking for what you sell. That makes it the stronger first channel for some businesses and a waste of money for others, and the pricing conversation is where most Kenyan SMEs get misled.",
      "Start here if you are deciding between search and social, or trying to work out what a fair retainer looks like.",
    ],
    postSlugs: [
      "google-ads-location-targeting-kenya",
      "bidding-on-competitor-names-google-ads-kenya-2026",
      "branded-vs-non-branded-google-ads-kenya",
      "google-ads-cost-kenya-2026",
      "google-ads-vs-meta-ads-kenya-2026",
      "ad-mistakes-nairobi-smes-keep-making-2026",
      "peak-season-marketing-kenya-2026",
      "google-performance-max-kenya-2026",
      "google-ads-account-setup-guide-kenya-2026",
      "google-ads-manager-mcc-explained-kenya-2026",
      "google-local-services-ads-kenya-2026",
      "average-cost-per-click-google-ads-kenya-2026",
      "how-to-create-successful-ppc-campaign-kenya-2026",
      "best-tools-managing-google-ads-kenya-2026",
      "google-shopping-ads-merchant-center-kenya-2026",
      "negative-keywords-google-ads-kenya-2026",
      "google-ads-conversion-tracking-kenya-2026",
      "google-ads-quality-score-kenya-2026",
      "youtube-ads-for-kenyan-businesses-2026",
      "google-ads-bidding-strategies-explained-kenya-2026",
      "responsive-search-ads-headlines-kenya-2026",
    ],
    service: {
      name: "Google Ads Management",
      price: "From KES 45,000/month",
      blurb:
        "Search, Display and YouTube campaigns, keyword research, bid management, conversion tracking and monthly reporting.",
      href: "/agency/google-ads-management",
      pageSlug: "google-ads-management",
    },
    cta: {
      heading: "Not sure Google Ads is the right first channel?",
      body:
        "That is exactly the call to have before you spend anything. Thirty minutes, no charge, and I'll tell you if search is wrong for your business.",
      label: "Book a Google Ads Strategy Call",
      href: CALENDLY_URL,
      external: true,
    },
    metaTitle: "Google Ads in Kenya — Costs, Channel Choice and Campaign Guides",
    metaDescription:
      "Guides on Google Ads for Kenyan businesses: management costs, Google vs Meta, the mistakes that waste budget, and peak season planning.",
  },
  {
    slug: "local-seo",
    name: "Local SEO for Nairobi",
    icon: MapPin,
    tagline: "Getting found on Google and Maps without paying for every click.",
    intro: [
      "Most Nairobi businesses are invisible in local search and have no idea, because nobody ever tells them. The fixes are usually unglamorous: a properly filled Google Business Profile, pages built around what customers actually type, and a site that loads on a Kenyan mobile connection.",
      "These articles cover the diagnosis, the realistic cost of fixing it, and the local search work that moves the needle fastest.",
    ],
    postSlugs: [
      "google-business-profile-holiday-hours-kenya",
      "google-your-business-name-what-customers-see-kenya-2026",
      "keyword-stuffed-business-name-google-profile-kenya-2026",
      "google-business-profile-service-area-nairobi",
      "why-your-nairobi-business-isnt-showing-up-on-google-2026",
      "google-business-profile-setup-nairobi-2026",
      "seo-pricing-for-kenyan-smes-2026",
      "get-more-google-reviews-nairobi-2026",
      "local-keyword-research-nairobi-2026",
      "location-pages-seo-nairobi-2026",
      "ai-search-chatgpt-local-business-kenya-2026",
      "local-backlinks-citations-kenya-2026",
      "how-google-maps-ranks-businesses-nairobi-2026",
      "core-web-vitals-website-speed-kenya-2026",
    ],
    service: {
      name: "SEO Optimization",
      price: "From KES 45,000/month",
      blurb:
        "On-page, technical and local SEO built around how Kenyan customers actually search, including Google Business Profile and Maps visibility.",
      href: "/agency/seo-services-nairobi",
      pageSlug: "seo-services-nairobi",
    },
    cta: {
      heading: "Find out why you are not ranking",
      body:
        "Start with a free audit. I'll share what needs attention in a written report or a call within 1-2 days.",
      label: "Book an SEO Strategy Call",
      href: CALENDLY_URL,
      external: true,
    },
    metaTitle: "Local SEO for Nairobi Businesses — Google Business Profile, Maps and Rankings",
    metaDescription:
      "Local SEO guides for Nairobi and Kenyan businesses: why you are not showing up on Google, how to set up Google Business Profile properly, and what SEO costs.",
  },
  {
    slug: "lead-generation",
    name: "Lead Generation",
    icon: Magnet,
    tagline: "Turning clicks into actual enquiries, and enquiries into sales.",
    intro: [
      "Traffic is not the problem for most Kenyan SMEs. The gap is between the click and the enquiry, and then between the enquiry and someone actually following up on it. A campaign can look healthy in Ads Manager and still produce nothing you can bank.",
      "This hub covers where leads come from, why ads get clicks but no calls, and what happens on WhatsApp after the lead lands.",
    ],
    postSlugs: [
      "meta-lead-forms-vs-whatsapp-vs-landing-page-kenya",
      "look-trustworthy-online-scam-fears-kenya-2026",
      "reduce-appointment-no-shows-leads-kenya",
      "lead-generation-campaigns-kenya-2026",
      "dm-for-price-is-costing-you-sales-kenya-2026",
      "whatsapp-as-a-sales-channel-kenya-2026",
      "ad-mistakes-nairobi-smes-keep-making-2026",
      "ad-creative-testing-kenyan-brands-2026",
      "convey-communications-case-study-10x-leads",
      "landing-page-that-converts-kenya-2026",
      "whatsapp-lead-follow-up-system-kenya-2026",
      "good-cost-per-lead-kenya-2026",
      "lead-magnets-for-kenyan-businesses-2026",
      "data-protection-act-marketing-kenya-2026",
      "lead-qualification-questions-whatsapp-kenya-2026",
      "whatsapp-broadcast-vs-email-marketing-kenya-2026",
      "why-tech-builders-struggle-to-market-and-sell-kenya-2026",
    ],
    service: {
      name: "GROWTH Retainer — Lead Generation",
      price: "From KES 50,000/month",
      blurb:
        "Two platforms managed end to end: full campaign management, creative direction, weekly optimization, bi-weekly reporting and WhatsApp support.",
      href: "/agency/services",
      pageSlug: "lead-generation",
    },
    cta: {
      heading: "Getting clicks but no enquiries?",
      body:
        "That is usually fixable in weeks, not months, and it is the first thing I look at on a call. Bring your numbers and we'll find the break.",
      label: "Book a Lead Generation Strategy Call",
      href: CALENDLY_URL,
      external: true,
    },
    metaTitle: "Lead Generation for Kenyan Businesses — Campaigns, WhatsApp and Follow-Up",
    metaDescription:
      "How Kenyan SMEs actually generate leads online: campaigns that convert, why ads get clicks but no enquiries, and using WhatsApp as a sales channel.",
  },
  {
    slug: "pricing-and-buying",
    name: "Pricing & Buying Advice",
    icon: Tag,
    tagline: "What marketing costs in Kenya, and how to buy it without getting burned.",
    intro: [
      "Almost every Kenyan SME that tells me marketing does not work for them has paid someone before. The budget was rarely the problem — the brief, the expectations and the fit were. And nobody publishes real numbers, which makes the whole thing easy to get wrong.",
      "These are the honest ones: what things cost, how to vet whoever you are about to hire, what an audit actually surfaces, and why I turn work down.",
    ],
    postSlugs: [
      "monthly-marketing-report-what-to-expect-kenya",
      "black-friday-kenya-should-small-business-bother-2026",
      "changing-marketing-agency-handover-kenya",
      "seo-pricing-for-kenyan-smes-2026",
      "google-ads-cost-kenya-2026",
      "how-to-choose-a-digital-marketing-agency-nairobi-2026",
      "what-a-digital-marketing-audit-finds-kenya-2026",
      "real-reason-kenyan-smes-fail-at-marketing",
      "what-nobody-tells-you-about-pricing-your-services-kenya",
      "why-i-stopped-taking-every-client-who-could-pay",
      "ai-marketing-honest-take-2026",
      "freelance-digital-marketer-vs-agency-kenya-2026",
      "what-does-a-digital-marketing-specialist-do-kenya-2026",
      "brand-strategy-before-running-ads-kenya-2026",
      "digital-marketing-budget-kenyan-sme-2026",
      "how-much-does-a-website-cost-kenya-2026",
      "who-owns-your-ad-account-kenya-2026",
      "is-your-marketing-actually-paying-kenya-2026",
      "hire-in-house-marketer-or-outsource-kenya-2026",
      "marketing-retainer-vs-project-vs-commission-kenya-2026",
      "marketing-contract-checklist-kenya-2026",
      "hiring-lessons-127-internship-applications-kenya-2026",
    ],
    service: {
      name: "Digital Marketing Audit",
      price: "Free for now",
      blurb:
        "A review of your ads, site, search presence and tracking. Findings shared in a written report or a call within 1-2 days.",
      href: "/agency/digital-marketing-audit",
      pageSlug: "digital-marketing-audit",
    },
    cta: {
      heading: "Start with an audit, not a retainer",
      body:
        "Not sure what needs fixing? The audit is free for now, with clear next steps and no obligation to book ongoing work.",
      label: "Request an Audit",
      href: "/agency/contact",
    },
    metaTitle: "What Digital Marketing Costs in Kenya — Pricing and Buying Advice",
    metaDescription:
      "Real numbers on what SEO, Google Ads and marketing retainers cost in Kenya, how to choose an agency in Nairobi, and what a digital marketing audit finds.",
  },
  {
    slug: "tiktok-and-social",
    name: "TikTok & Social",
    icon: Video,
    tagline: "Short-form video, platform choice and turning attention into sales.",
    intro: [
      "Organic reach on TikTok in Kenya is still cheaper than anything you can buy, but only if the creative earns it. Choosing the wrong platform for your audience, or treating TikTok like Instagram, wastes the whole advantage.",
      "Here is how I think about platform choice, what a campaign that reached four million views actually looked like, and where the sale eventually closes.",
    ],
    postSlugs: [
      "how-often-to-post-on-social-media-kenya",
      "ugc-isnt-a-strategy-media-buyer-saves-money-kenya-2026",
      "why-instagram-followers-dont-buy-kenya-2026",
      "fake-followers-bought-likes-cost-kenya-2026",
      "repeatable-short-video-series-business-kenya",
      "tiktok-vs-instagram-for-kenyan-brands-2026",
      "0-to-4-million-tiktok-views-behind-the-campaign",
      "video-ads-vs-static-ads-kenya-2026",
      "whatsapp-as-a-sales-channel-kenya-2026",
      "tiktok-ads-manager-setup-guide-kenya-2026",
      "social-media-marketing-services-kenya-cost-2026",
      "how-to-develop-social-media-marketing-strategy-kenya-2026",
      "best-social-media-platforms-for-marketing-kenya-2026",
      "best-social-media-marketing-tools-kenya-2026",
      "tiktok-marketing-strategy-brand-awareness-kenya-2026",
      "instagram-reels-vs-tiktok-for-business-kenya-2026",
      "sheng-in-ads-when-it-sells-kenya-2026",
      "video-production-for-small-businesses-kenya-2026",
      "tiktok-spark-ads-kenya-2026",
      "working-with-creators-influencers-kenya-2026",
      "social-media-content-calendar-small-business-kenya-2026",
      "video-hooks-first-three-seconds-kenya-2026",
      "linkedin-for-b2b-marketing-kenya-2026",
      "community-management-replying-to-comments-kenya-2026",
      "short-video-editing-workflow-small-business-kenya-2026",
    ],
    service: {
      name: "TikTok Ads & Social Media Management",
      price: "From KES 40,000/month",
      blurb:
        "Campaign strategy, creative direction, audience targeting and community management across TikTok and Instagram.",
      href: "/agency/services#service-tiktok-ads",
      pageSlug: "social-media-management",
    },
    cta: {
      heading: "Want short-form video that actually performs?",
      body:
        "Bring me your product and audience on a free call and I'll tell you whether TikTok, Instagram or neither is where your budget belongs.",
      label: "Book a Social Strategy Call",
      href: CALENDLY_URL,
      external: true,
    },
    metaTitle: "TikTok & Social Media Marketing for Kenyan Brands",
    metaDescription:
      "TikTok and social media guides for Kenyan brands: platform choice, short-form video that converts, and using WhatsApp as a real sales channel.",
  },
  {
    slug: "case-studies",
    name: "Campaign Case Studies",
    icon: Share2,
    tagline: "Real campaigns, real numbers, including what did not work.",
    intro: [
      "Numbers with the campaign behind them are more useful than a portfolio of logos. Each of these breaks down the brief, the budget, the creative decisions and the result — including the parts that went sideways.",
      "If you want to know how I actually work before you hire me, read these rather than the services page.",
    ],
    postSlugs: [
      "black-friday-sale-day-slow-best-day-after-case-study-2026",
      "black-friday-182-orders-skincare-retailer-case-study-2026",
      "average-order-value-by-campaign-case-study-kenya",
      "google-ads-case-study-weakest-campaign-kenya",
      "meta-ads-turnaround-case-study-kenya-2026",
      "property-leads-lost-in-the-inbox-case-study-2026",
      "seven-lessons-two-platforms-one-retailer-case-study-2026",
      "google-ads-launch-case-study-kenya-2026",
      "meta-and-google-ads-together-case-study-kenya-2026",
      "instagram-577000-views-one-week-case-study-2026",
      "514000-people-kes-8255-awareness-case-study-2026",
      "meta-sales-campaign-types-ranked-case-study-2026",
      "convey-communications-case-study-10x-leads",
      "0-to-4-million-tiktok-views-behind-the-campaign",
      "nyeri-county-campaign-hyper-local-marketing",
      "how-i-landed-national-press-coverage-for-iclear",
      "iclear-water-initiative-baobab-school",
    ],
    service: {
      name: "Full Performance Marketing Retainers",
      price: "From KES 40,000/month",
      blurb:
        "The STARTER, GROWTH and SCALE retainers behind these campaigns — scoped to your ad spend and number of platforms.",
      href: "/agency/services",
      pageSlug: "digital-marketing-kenya",
    },
    cta: {
      heading: "Want results like these for your brand?",
      body:
        "Send me a short brief and I'll come back within 24 hours with a tailored proposal, or book a free call first if you'd rather talk it through.",
      label: "Send a Project Brief",
      href: "/agency/contact",
    },
    metaTitle: "Digital Marketing Case Studies — Kenyan Campaigns and Results",
    metaDescription:
      "Campaign breakdowns from Kenyan brands: 10x qualified leads, 4 million TikTok views, hyper-local county campaigns and national press coverage.",
  },
  {
    slug: "skincare-and-beauty",
    name: "Skincare & Beauty",
    icon: Sparkles,
    tagline: "Trust, claims, WhatsApp consultations and repeat purchase for skincare brands.",
    intro: [
      "Skincare is bought on trust. Buyers worry about fake products, they want advice before they pay, and the brands that grow are the ones that bring customers back when the bottle runs out. Clicks alone do not do any of that.",
      "These guides cover what you can say in ads, how to sell on WhatsApp, which offers earned their budget in a real beauty retailer's account, and how to build proof buyers believe.",
    ],
    postSlugs: [
      "skincare-product-pages-skin-type-kenya",
      "digital-marketing-for-skincare-brands-kenya-2026",
      "what-you-can-and-cant-say-in-skincare-ads-kenya-2026",
      "selling-skincare-on-whatsapp-consultations-kenya-2026",
      "skincare-ad-creative-what-to-show-kenya-2026",
      "launching-a-new-skincare-product-kenya-2026",
      "skincare-repeat-customers-replenishment-kenya-2026",
      "skincare-trust-fake-products-reviews-kenya-2026",
      "skincare-offers-bundles-restocks-product-days-kenya-2026",
      "meta-ads-turnaround-case-study-kenya-2026",
      "meta-sales-campaign-types-ranked-case-study-2026",
      "seven-lessons-two-platforms-one-retailer-case-study-2026",
      "ugc-isnt-a-strategy-media-buyer-saves-money-kenya-2026",
      "working-with-creators-influencers-kenya-2026",
      "look-trustworthy-online-scam-fears-kenya-2026",
      "digital-marketing-for-salons-and-spas-kenya-2026",
    ],
    service: {
      name: "Meta Ads Management",
      price: "From KES 40,000/month",
      blurb:
        "Campaign strategy and setup, audience research, creative direction, weekly optimization and monthly reporting.",
      href: "/agency/meta-ads-management",
      pageSlug: "meta-ads-management",
    },
    cta: {
      heading: "Selling skincare and not sure where the money is going?",
      body:
        "Book a free 30-minute call. Bring your ad account and your WhatsApp chats, and I'll tell you plainly where the leaks are.",
      label: "Book a Skincare Strategy Call",
      href: CALENDLY_URL,
      external: true,
    },
    metaTitle: "Skincare Marketing in Kenya: Ads, WhatsApp, Trust and Repeat Sales",
    metaDescription:
      "Marketing guides for Kenyan skincare and beauty brands: safe ad claims, WhatsApp consultations, offers that sold, repeat purchase and building trust with buyers.",
  },
  {
    slug: "real-estate",
    name: "Real Estate",
    icon: Building2,
    tagline: "Property ads, site visits and trust for developers and agents.",
    intro: [
      "Property is a considered purchase, and most of the money is lost between the enquiry and the site visit. A cheap message on the dashboard says very little about whether a buyer is coming.",
      "These guides cover running Meta ads for property, replying fast on WhatsApp, marketing off-plan projects, local search and reaching buyers abroad.",
    ],
    postSlugs: [
      "property-video-walkthrough-phone-kenya",
      "digital-marketing-for-real-estate-kenya-2027",
      "meta-ads-for-property-developers-kenya-2026",
      "property-enquiry-to-site-visit-whatsapp-kenya-2026",
      "property-cost-per-site-visit-not-cost-per-lead-kenya-2026",
      "property-leads-lost-in-the-inbox-case-study-2026",
      "off-plan-property-marketing-trust-kenya-2026",
      "selling-property-to-kenyan-diaspora-marketing-2026",
      "property-seo-neighbourhood-pages-nairobi-2026",
      "lead-qualification-questions-whatsapp-kenya-2026",
      "whatsapp-lead-follow-up-system-kenya-2026",
      "reduce-appointment-no-shows-leads-kenya",
      "location-pages-seo-nairobi-2026",
    ],
    service: {
      name: "GROWTH Retainer — Lead Generation",
      price: "From KES 50,000/month",
      blurb:
        "Two platforms managed end to end: full campaign management, creative direction, weekly optimization, bi-weekly reporting and WhatsApp support.",
      href: "/agency/services",
      pageSlug: "lead-generation",
    },
    cta: {
      heading: "Getting enquiries but few site visits?",
      body:
        "Bring your ad numbers and a few real chats. We'll find where the buyers are dropping out.",
      label: "Book a Property Marketing Call",
      href: CALENDLY_URL,
      external: true,
    },
    metaTitle: "Real Estate Marketing in Kenya: Property Ads, Site Visits and Trust",
    metaDescription:
      "Marketing guides for Kenyan developers and agents: Meta ads for property, WhatsApp site-visit booking, off-plan trust, neighbourhood SEO and diaspora buyers.",
  },
  {
    slug: "ecommerce-growth",
    name: "E-commerce Growth",
    icon: ShoppingCart,
    tagline: "Profit, delivery, reviews and where to send your ad traffic.",
    intro: [
      "Most online stores in Kenya do not have a traffic problem. They have a gap between the click and the delivered, paid order, and the cost of closing it is mostly in checkout, trust and delivery.",
      "These guides cover working out profit rather than ROAS, handling cash on delivery, collecting reviews, choosing a landing page and getting a new store to its first 100 orders.",
    ],
    postSlugs: [
      "free-delivery-threshold-kenya-online-store",
      "digital-marketing-for-ecommerce-kenya-2027",
      "roas-is-not-profit-kenyan-online-stores-track-2026",
      "cash-on-delivery-vs-pay-first-fake-orders-kenya-2026",
      "customer-reviews-photos-free-ugc-online-store-kenya-2026",
      "where-to-send-ad-traffic-product-page-collection-whatsapp-kenya-2026",
      "first-100-orders-new-online-store-kenya-2026",
      "ugc-isnt-a-strategy-media-buyer-saves-money-kenya-2026",
      "shopify-traffic-no-sales-kenya",
      "shopify-mpesa-payments-kenya",
      "shopify-abandoned-checkout-recovery",
      "meta-retargeting-small-budget-kenya-2026",
      "google-shopping-ads-merchant-center-kenya-2026",
      "seven-lessons-two-platforms-one-retailer-case-study-2026",
      "black-friday-182-orders-skincare-retailer-case-study-2026",
      "black-friday-sale-day-slow-best-day-after-case-study-2026",
    ],
    service: {
      name: "Meta Ads Management",
      price: "From KES 40,000/month",
      blurb:
        "Campaign strategy and setup, audience research, creative direction, weekly optimization and monthly reporting.",
      href: "/agency/meta-ads-management",
      pageSlug: "meta-ads-management",
    },
    cta: {
      heading: "Orders coming in, but not much profit?",
      body:
        "Book a free call with your ad numbers and your delivery figures. We'll work out your break-even and where the money is leaking.",
      label: "Book an E-commerce Strategy Call",
      href: CALENDLY_URL,
      external: true,
    },
    metaTitle: "E-commerce Marketing in Kenya: Profit, Delivery, Reviews and Ads",
    metaDescription:
      "E-commerce guides for Kenyan online stores: break-even ROAS, cash on delivery, customer reviews, landing pages for ads and a plan for your first 100 orders.",
  },
];

export const getHubBySlug = (slug?: string) =>
  blogHubs.find((h) => h.slug === slug || (slug !== undefined && h.aliases?.includes(slug)));

/**
 * Where a hub's "related service" link should point. Prefers the dedicated
 * service page, but falls back to the agency-page anchor while that page is
 * still a draft, so live pages never link readers into unreviewed copy.
 */
export const resolveHubServiceHref = (hub: BlogHub) => {
  const page = hub.service.pageSlug ? getServicePageBySlug(hub.service.pageSlug) : undefined;
  return page && !page.draft ? `/agency/${page.slug}` : hub.service.href;
};

/** Descriptive anchor text for a hub's service link, naming the service. */
export const hubServiceLinkLabel = (hub: BlogHub) => {
  const page = hub.service.pageSlug ? getServicePageBySlug(hub.service.pageSlug) : undefined;
  return page && !page.draft ? `See ${page.navLabel} service and pricing` : "See all services and pricing";
};

/** Posts belonging to a hub, resolved and filtered to slugs that actually exist. */
export const getHubPosts = (hub: BlogHub): BlogPost[] =>
  hub.postSlugs
    .map((slug) => blogPosts.find((p) => p.slug === slug))
    .filter((p): p is BlogPost => Boolean(p));

/** Every hub that features a given post. A post can sit in more than one hub. */
export const getHubsForPost = (slug: string) => blogHubs.filter((h) => h.postSlugs.includes(slug));

/** The hub used for breadcrumbs, the in-article service link and the CTA. */
export const getPrimaryHubForPost = (slug: string) => getHubsForPost(slug)[0];

/**
 * Posts related to a given one: hub siblings first, then anything sharing the
 * category, so recommendations stay inside the topic the reader is already in.
 * Always returns at least `limit` posts where the blog is big enough, which is
 * what guarantees the "every post links to two other articles" rule.
 */
export const getRelatedByHub = (slug: string, limit = 3): BlogPost[] => {
  const post = blogPosts.find((p) => p.slug === slug);
  if (!post) return [];

  const seen = new Set<string>([slug]);
  const picks: BlogPost[] = [];

  const push = (candidate?: BlogPost) => {
    if (!candidate || seen.has(candidate.slug) || picks.length >= limit) return;
    seen.add(candidate.slug);
    picks.push(candidate);
  };

  getHubsForPost(slug).forEach((hub) => getHubPosts(hub).forEach(push));
  blogPosts.filter((p) => p.category === post.category).forEach(push);
  blogPosts.forEach(push);

  return picks;
};

/** Posts not featured in any hub, so the index never silently drops an article. */
export const getUnhubbedPosts = (): BlogPost[] =>
  blogPosts.filter((p) => getHubsForPost(p.slug).length === 0);
