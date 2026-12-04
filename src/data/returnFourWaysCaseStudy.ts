import type { InsightCaseStudy } from "@/data/insightCaseStudies";

// Anonymised: the client is a Kenyan skincare retailer and is deliberately not
// named. Same source as the November case study (the store's November 2026
// report), told from a different angle: how the return changes with what is
// counted. Order values and spend are from the report. Return figures and the
// completed and traced spend shares are calculated from it.
export const returnFourWays: InsightCaseStudy = {
  slug: "four-return-on-ad-spend-figures-one-month-case-study-2026",
  chip: "Meta Ads and Google Ads · November 2026 · one store, one spend",
  headline: { value: "2.7x to 6.2x", label: "return on the same KES 177,370 of ad spend, depending on what you count" },
  stats: [
    { value: "5.60x", label: "On all real sales", note: "KES 992,945 across 182 orders" },
    { value: "3.24x", label: "On completed orders only", note: "KES 575,360 across 103 orders" },
    { value: "2.68x", label: "On orders traced to ads", note: "KES 474,855 across 92 orders" },
  ],
  note: "The spend is the same in every figure: KES 177,370 on Meta (KES 100,391) and Google (KES 76,979) in November 2026. Only the order value on top changes.",
  barsTitle: "Return on KES 177,370, by what is counted",
  bars: [
    { label: "Every order placed", value: 6.17, display: "6.17x", sub: "KES 1,093,555 · 198 orders, including failed and cancelled" },
    { label: "Real sales", value: 5.6, display: "5.60x", sub: "KES 992,945 · 182 orders, Completed plus Processing" },
    { label: "Completed orders only", value: 3.24, display: "3.24x", sub: "KES 575,360 · 103 orders" },
    { label: "Orders traced to ads", value: 2.68, display: "2.68x", sub: "KES 474,855 · 92 orders", highlight: true },
  ],
  barsNote: "Return is order value divided by ad spend, worked out from the store's November report.",
  points: [
    {
      title: "Nothing changed but the count",
      body: "Same store, same month, same spend. The four figures differ because each counts a different set of orders as a sale or credits a different set to the ads.",
    },
    {
      title: "Failed orders flatter the top figure",
      body: "Of 198 orders placed, 12 failed (KES 87,150) and 4 were cancelled (KES 13,460). Dropping them takes the return from 6.17x to 5.60x.",
    },
    {
      title: "Unsettled cash on delivery is the middle gap",
      body: "79 real sales worth KES 417,585 are cash on delivery and still Processing. Count only Completed orders and the return falls to 3.24x, which is a floor, not the truth.",
    },
    {
      title: "Credit to ads is the last gap",
      body: "Only 92 of the 182 real sales were traced to a paid ad. The other 90 came from free search, direct visits, unpaid social and referrals, so 2.68x is the strictest view.",
    },
  ],
  more: [
    {
      kind: "table",
      title: "The four figures side by side",
      headers: ["What you count", "Order value", "Return", "Ad spend as a share"],
      rows: [
        ["Every order placed, including failed and cancelled", "KES 1,093,555", "6.17x", "16.2%"],
        ["Real sales: Completed plus Processing", "KES 992,945", "5.60x", "17.9%"],
        ["Completed orders only", "KES 575,360", "3.24x", "30.8%"],
        ["Orders traced to Meta and Google ads", "KES 474,855", "2.68x", "37.4%"],
      ],
      note: "Ad spend as a share is spend divided by order value. The first two shares are in the store's report. The last two are calculated from it.",
    },
    {
      kind: "bars",
      title: "Ad spend as a share of real sales, by week",
      bars: [
        { label: "2 to 8 Nov", value: 26.5, display: "26.5%", sub: "KES 37,070 spent on KES 139,655 of sales" },
        { label: "9 to 15 Nov", value: 22.5, display: "22.5%", sub: "KES 48,318 spent on KES 214,690" },
        { label: "16 to 22 Nov", value: 16.2, display: "16.2%", sub: "KES 47,491 spent on KES 294,060" },
        { label: "23 to 29 Nov", value: 14.8, display: "14.8%", sub: "KES 36,768 spent on KES 248,015", highlight: true },
      ],
      note: "1 and 30 November are single days and are left out. Lower is better. The share fell every full week, whichever return figure you prefer.",
    },
    {
      kind: "table",
      title: "Return by platform, on orders traced to ads",
      headers: ["Platform", "Spend", "Traced orders", "Order value", "Return"],
      rows: [
        ["Meta Ads", "KES 100,391", "53", "KES 301,965", "3.01x"],
        ["Google Ads", "KES 76,979", "39", "KES 172,890", "2.25x"],
      ],
      total: ["Both", "KES 177,370", "92", "KES 474,855", "2.68x"],
      note: "Calculated from the store's report. Google Ads counted 67 conversions in its own dashboard, so its count and the store's do not match.",
    },
    {
      kind: "steps",
      title: "Which figure for which decision",
      items: [
        {
          title: "Is the business healthy with ads on? Use 5.60x",
          body: "It counts every real sale, but it also credits ads with sales that free search and word of mouth would have brought anyway.",
        },
        {
          title: "What did the ads directly bring? Use 2.68x",
          body: "It is the strictest view and can undercount, because someone who sees an ad and later types the address is counted as direct.",
        },
        {
          title: "How much is already banked? Use 3.24x as a floor",
          body: "It rises as the open cash-on-delivery orders are confirmed. 39 of them are over two weeks old.",
        },
        {
          title: "Never quote the biggest figure alone",
          body: "Say what counted as a sale and what was credited to ads, then watch the spend share fall over the weeks.",
        },
      ],
      note: "This is how I would use the figures. It is not a result.",
    },
  ],
};
