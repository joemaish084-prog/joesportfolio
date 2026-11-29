/**
 * Copy for the ad budget calculator page, shared by the page, its FAQ schema
 * and the prerendered HTML. Every answer restates something already published
 * on the site (blog posts, agency pricing) rather than new claims.
 */

export const CALCULATOR_PATH = "/agency/ad-budget-calculator";

export const CALCULATOR_TITLE = "Ad Budget Calculator for Kenyan Businesses";

export const CALCULATOR_INTRO =
  "Find out how many sales your ad budget needs. Start with what you plan to spend and what a typical sale brings in.";

export const CALCULATOR_METHOD = [
  "Plan a budget divides your ad spend by the amount a typical sale brings in. It rounds up to show how many sales would bring in at least as much revenue as you spend on ads.",
  "If you enter what it costs you to deliver a sale, the planner uses the amount left after that cost. This shows how many sales would cover both the cost of delivering them and your ad budget.",
  "Detailed forecast uses your cost per enquiry and enquiries per sale to estimate sales from your budget. It applies your profit margin and subtracts ad spend and any selected management fee to estimate the monthly profit or loss.",
];

export const CALCULATOR_FAQS: { q: string; a: string }[] = [
  {
    q: "How much should a Kenyan business spend on Meta Ads?",
    a: "For most Kenyan SMEs a workable starting point is KES 700 to KES 1,500 per day per ad set, run for at least fourteen days before judging results. Below that, the algorithm gathers data too slowly and you pay for a permanent testing phase.",
  },
  {
    q: "What is a good cost per lead in Kenya?",
    a: "It varies enormously by industry, so judge it against what a converted customer is worth rather than against a number that sounds good. If your cost per lead is KES 400 and one in eight leads becomes a KES 10,000 sale, the campaign is working even though KES 400 sounds high on its own.",
  },
  {
    q: "I don't know my cost per lead yet. What should I enter?",
    a: "Start with Plan a budget. Enter a monthly budget and what a typical sale brings in to get a sales target. Once you have numbers from your own ads, use Detailed forecast.",
  },
  {
    q: "Does the calculator include your management fee?",
    a: "The management fee is optional in Detailed forecast, and its example includes it. Management starts at KES 40,000 a month for Meta Ads, KES 45,000 for Google Ads and KES 70,000 for multi-platform retainers. Ad spend goes directly to Meta or Google.",
  },
];

/** Posts that go deeper on the numbers behind the calculator. */
export const CALCULATOR_READING = [
  "how-much-should-a-kenyan-sme-spend-on-meta-ads",
  "lead-generation-campaigns-kenya-2026",
  "average-cost-per-click-google-ads-kenya-2026",
  "google-ads-cost-kenya-2026",
];

/** Blog topic hubs whose posts link to the calculator. */
export const CALCULATOR_HUBS = ["meta-ads", "paid-search", "lead-generation", "pricing-and-buying"];
