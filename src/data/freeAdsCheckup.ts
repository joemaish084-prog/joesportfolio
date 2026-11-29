import { formatKes, packageFeeKes } from "@/data/services";

/** Copy for /free-ads-check-up, shared by the page and its structured data. */
export const freeAdsCheckup = {
  path: "/free-ads-check-up",
  label: "Free Ads Check-Up",
  /** Date the page content last changed (YYYY-MM-DD), used as the sitemap lastmod. */
  updated: "2026-11-29",
  metaTitle: "Free Ads Check-Up for Kenyan Businesses | JM Marketing",
  metaDescription:
    "Spending on Facebook, Instagram, TikTok or Google ads but not getting sales? Get a free ads check-up on WhatsApp within 24 hours.",
  headline: "Free Ads Check-Up for Kenyan Businesses",
  subline:
    "Spending on Facebook, Instagram, TikTok or Google ads but not getting sales? Send me your page or ad account and I'll tell you what's wasting your money, free.",
  whatYouGet:
    "The 3 biggest things wasting your ad budget, 1 quick fix you can do yourself today, and an honest view of whether ads are right for your business right now.",
  steps: [
    "Tap the WhatsApp button and send your business name and page or ad account link.",
    "I review your ads.",
    "You get your check-up on WhatsApp within 24 hours.",
  ],
  whoFor: "Business owners in Kenya already running ads, or about to start.",
  cost: `Free. No obligation. If you want me to fix it, my monthly plans start from KES ${formatKes(packageFeeKes("STARTER"))} (3-month minimum, then month-to-month). Ad budget is separate.`,
  faqs: [
    {
      q: "Is it really free?",
      a: "Yes. The check-up is free, with no obligation. You only pay if you choose to have me fix what I find.",
    },
    {
      q: "What do I need to send?",
      a: "Your business name and your page or ad account link. Send both on WhatsApp.",
    },
    {
      q: "How long does it take?",
      a: "You get your check-up on WhatsApp within 24 hours.",
    },
  ],
};
