import type { InsightCaseStudy } from "@/data/insightCaseStudies";

export const novemberSkincare: InsightCaseStudy = {
  chip: "Meta Ads and Google Ads · 1 to 30 Nov 2026",
  headline: { value: "KES 992,945", label: "in November store order value" },
  stats: [
    { value: "92", label: "Orders traced to ads", note: "KES 474,855 in order value" },
    { value: "KES 177,370", label: "Combined ad spend" },
    { value: "2.68x", label: "Return on ad spend", note: "Ad-attributed order value divided by ad spend" },
  ],
  note: "Order value includes 103 completed orders and 79 cash-on-delivery orders still processing. The figures exclude failed and cancelled orders.",
  barsTitle: "November order value by source",
  bars: [
    { label: "Meta Ads", value: 301965, display: "KES 301,965", sub: "53 orders · KES 100,391 spent", highlight: true },
    { label: "Organic Google search", value: 254330, display: "KES 254,330", sub: "41 orders" },
    { label: "Google Ads", value: 172890, display: "KES 172,890", sub: "39 orders · KES 76,979 spent", highlight: true },
    { label: "Direct", value: 158540, display: "KES 158,540", sub: "28 orders" },
    { label: "Unpaid social and referrals", value: 105220, display: "KES 105,220", sub: "21 orders" },
  ],
  barsNote: "Sources come from the November store report. The last row includes unpaid Facebook and Instagram orders as well as referrals.",
  points: [
    {
      title: "Placed orders rose from 108 to 198",
      body: "Ad spend rose from KES 132,866 in October to KES 177,370 in November. Of the 198 November orders placed, 182 were completed or still processing.",
    },
    {
      title: "Meta’s Black Friday offer brought cheaper visits",
      body: "The sale campaign averaged KES 9.51 per landing page view. The October campaign, which also spent in November, averaged KES 23.07 per view.",
    },
    {
      title: "Brand Search had the lowest cost per conversion",
      body: "Google Ads reported KES 499 per conversion for Brand Search, KES 835 for Shopping and KES 4,888 for generic Search. These costs use Google Ads’ conversion counts.",
    },
    {
      title: "The highest-value day came after Black Friday",
      body: "Black Friday itself brought in seven orders worth KES 21,100 across the store. On 30 November, 11 orders totalled KES 91,125, the highest daily order value of the month.",
    },
  ],
};
