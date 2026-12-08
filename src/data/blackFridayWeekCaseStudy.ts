import type { InsightCaseStudy } from "@/data/insightCaseStudies";

// Anonymised: the client is a Kenyan skincare retailer and is deliberately not
// named. Campaign names are replaced with generic descriptions. Figures are from
// the November 2026 store and ads report. Anything marked "calculated" is worked
// out from that report, and the closing steps are recommendations, not results.
export const blackFridayWeek: InsightCaseStudy = {
  slug: "black-friday-sale-day-slow-best-day-after-case-study-2026",
  chip: "Meta Ads · Black Friday week · 18 to 30 Nov 2026",
  before: {
    value: "About 9 orders a day",
    label: "in the five days before the sale week, 18 to 22 November",
  },
  headlineTag: "On Black Friday",
  headline: { value: "7 orders", label: "on Black Friday itself, the day the sale was meant to peak" },
  stats: [
    { value: "−37%", label: "Meta daily spend from 20 Nov", note: "KES 4,540 a day before, KES 2,863 after" },
    { value: "14 orders", label: "From 24 to 27 Nov", note: "KES 76,370 in four days" },
    { value: "KES 91,125", label: "On 30 Nov, the month’s best day", note: "11 orders, only 3 traced to ads" },
  ],
  barsTitle: "Orders per day through the sale week",
  bars: [
    {
      label: "18 to 22 Nov",
      detail: "5 days",
      value: 8.6,
      display: "About 9 a day",
      sub: "43 orders · KES 211,060 across the five days",
    },
    { label: "23 Nov", value: 14, display: "14 orders", sub: "KES 75,375" },
    { label: "24 Nov", value: 2, display: "2 orders", sub: "KES 5,680" },
    { label: "25 Nov", value: 1, display: "1 order", sub: "KES 11,700" },
    { label: "26 Nov", value: 4, display: "4 orders", sub: "KES 37,890" },
    { label: "27 Nov", detail: "Black Friday", value: 7, display: "7 orders", sub: "KES 21,100", highlight: true },
    { label: "28 Nov", value: 7, display: "7 orders", sub: "KES 52,110" },
    { label: "29 Nov", value: 6, display: "6 orders", sub: "KES 44,160" },
    { label: "30 Nov", value: 11, display: "11 orders", sub: "KES 91,125 · best day of the month", highlight: true },
  ],
  barsNote:
    "Whole-store orders by day, counting completed and still-processing orders and leaving out failed and cancelled ones. The first bar is five days shown at its daily average (calculated), so it compares with the single days.",
  points: [
    {
      title: "The Black Friday offer was cheap to show",
      body: "Meta’s Black Friday campaign cost KES 9.51 for each landing page view, against KES 23.07 for the October campaign that was still running. Its link click-through rate was 4.05% against 2.66%.",
    },
    {
      title: "Meta spend had already slowed",
      body: "From 9 to 19 November Meta spent about KES 4,540 a day. From 20 November to the end of the month it spent KES 2,863 a day, 37% less (calculated). Black Friday itself got KES 3,833.",
    },
    {
      title: "The days up to Black Friday were the quiet ones",
      body: "From 24 to 27 November the store took 14 orders worth KES 76,370, which is 3.5 orders a day (calculated), against about 9 a day in the five days of 18 to 22 November.",
    },
    {
      title: "The best day came after the sale day",
      body: "30 November brought 11 orders worth KES 91,125. Only 3 of them, worth KES 7,870, were traced to a Meta or Google ad. The report does not say what drove the other 8.",
    },
  ],
  note: "Meta figures are from Meta Ads Manager and the order figures are from the store’s November 2026 report. The client is not named. Figures marked calculated are worked out from the report.",
  more: [
    {
      kind: "table",
      title: "Four stretches of the sale week",
      headers: ["Stretch", "Orders", "Order value", "Orders a day"],
      rows: [
        ["18 to 22 Nov, before (5 days)", "43", "KES 211,060", "8.6"],
        ["23 Nov, the Monday before (1 day)", "14", "KES 75,375", "14"],
        ["24 to 27 Nov, up to and including Black Friday (4 days)", "14", "KES 76,370", "3.5"],
        ["28 to 30 Nov, after (3 days)", "24", "KES 187,395", "8"],
      ],
      note: "Orders a day is orders divided by days (calculated). The three days after Black Friday brought 24 orders, more than the four days up to and including it.",
    },
    {
      kind: "bars",
      title: "Meta Ads spend per day",
      bars: [
        { label: "9 to 19 Nov", detail: "11 days", value: 4540, display: "KES 4,540 a day", sub: "Daily average" },
        { label: "27 Nov", detail: "Black Friday", value: 3833, display: "KES 3,833", sub: "That day’s spend" },
        { label: "20 to 30 Nov", detail: "11 days", value: 2863, display: "KES 2,863 a day", sub: "Daily average, 37% lower", highlight: true },
      ],
      note: "Black Friday’s spend sat between the two averages, so this was a slowdown from 20 November, not a cut on the sale day. The report does not say why spend slowed. One possibility is that more of the budget was used earlier in the month. That is a question to check in Ads Manager, not something the report shows.",
    },
    {
      kind: "bars",
      title: "Cost for each landing page view, lower is better",
      bars: [
        {
          label: "Black Friday sale campaign",
          value: 9.51,
          display: "KES 9.51",
          sub: "7,510 page views · KES 71,413 spent · 4.05% link click-through",
          highlight: true,
        },
        {
          label: "October sales campaign",
          detail: "paused",
          value: 23.07,
          display: "KES 23.07",
          sub: "1,256 page views · KES 28,978 spent · 2.66% link click-through",
        },
      ],
      note: "Both campaigns spent in November. Together they spent KES 100,391 on Meta and the store traced 53 orders worth KES 301,965 to it, a return of 3.0x (calculated).",
    },
    {
      kind: "bars",
      title: "Who brought the best day, 30 November",
      bars: [
        {
          label: "Traced to Meta or Google ads",
          value: 7870,
          display: "KES 7,870",
          sub: "3 orders",
        },
        {
          label: "Everything else",
          value: 83255,
          display: "KES 83,255",
          sub: "8 orders · the remainder of KES 91,125 (calculated)",
          highlight: true,
        },
      ],
      note: "Everything else covers free Google search, direct visits, unpaid social and referrals. The report does not show which of these brought each order, or what pulled people in on the last day of the month.",
    },
    {
      kind: "steps",
      title: "What the week suggests for the next sale",
      items: [
        {
          title: "Keep Meta spend level through the sale days",
          body: "Daily spend fell 37% from 20 November, and 24 to 27 November were the quietest days of the week. Set the sale-day budget before the sale and do not let it taper.",
        },
        {
          title: "Keep the offer and the ads on after the sale day",
          body: "28 to 30 November brought 24 orders and KES 187,395, more than the four days up to Black Friday. Do not stop on the day itself.",
        },
        {
          title: "Find out why 24 to 26 November were slow",
          body: "Those three days brought 7 orders. Check delivery and spend by day in Ads Manager, site speed and stock, and whether shoppers were waiting for Friday.",
        },
        {
          title: "Ask every buyer how they found the shop",
          body: "8 of the 11 orders on the best day had no ad trace. A one-line question at checkout or on WhatsApp would show where they came from.",
        },
      ],
      note: "These are recommendations drawn from the November numbers, not results.",
    },
  ],
};
