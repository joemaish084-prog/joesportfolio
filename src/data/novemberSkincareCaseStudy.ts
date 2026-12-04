import type { InsightCaseStudy } from "@/data/insightCaseStudies";

// Anonymised: the client is a Kenyan skincare retailer and is deliberately not
// named. Campaign names are replaced with generic descriptions. Figures are from
// the November 2026 store and ads report; return figures marked "calculated" are
// worked out from that report, not quoted from it.
export const novemberSkincare: InsightCaseStudy = {
  slug: "black-friday-182-orders-skincare-retailer-case-study-2026",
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
  more: [
    {
      kind: "table",
      title: "October against November",
      headers: ["", "October", "November", "Change"],
      rows: [
        ["Orders placed", "108", "198", "+83%"],
        ["Order value placed", "KES 547,850", "KES 1,093,555", "+100%"],
        ["Meta spend", "KES 61,892", "KES 100,391", "+62%"],
        ["Google spend", "KES 70,974", "KES 76,979", "+8%"],
        ["Total ad spend", "KES 132,866", "KES 177,370", "+33%"],
        ["Ad spend as a share of order value", "24.3%", "16.2%", "−8.1 points"],
      ],
      note: "Both months are on orders placed, as the monthly reports count them. That includes 16 failed or cancelled orders in November, so the order value is higher than the KES 992,945 of real sales above. Sales roughly doubled on a third more ad spend.",
    },
    {
      kind: "bars",
      title: "Real sales by week, with ad spend",
      bars: [
        { label: "1 Nov", detail: "Sunday only", value: 5400, display: "KES 5,400", sub: "1 order · KES 3,730 ad spend (69.1% of value)" },
        { label: "2 to 8 Nov", value: 139655, display: "KES 139,655", sub: "28 orders · KES 37,070 ad spend (26.5% of value)" },
        { label: "9 to 15 Nov", value: 214690, display: "KES 214,690", sub: "43 orders · KES 48,318 ad spend (22.5% of value)" },
        { label: "16 to 22 Nov", value: 294060, display: "KES 294,060", sub: "58 orders · KES 47,491 ad spend (16.2% of value)", highlight: true },
        { label: "23 to 29 Nov", value: 248015, display: "KES 248,015", sub: "41 orders · KES 36,768 ad spend (14.8% of value)" },
        { label: "30 Nov", detail: "Monday only", value: 91125, display: "KES 91,125", sub: "11 orders · KES 3,993 ad spend (4.4% of value)" },
      ],
      note: "The first and last rows are single days, so their spend shares are not comparable. Across the four full weeks, ad spend fell from 26.5% to 14.8% of order value as sales grew.",
    },
    {
      kind: "bars",
      title: "The sale week, day by day",
      bars: [
        { label: "18 to 22 Nov", detail: "5 days", value: 42212, display: "KES 211,060", sub: "43 orders · about KES 42,200 a day" },
        { label: "23 Nov", value: 75375, display: "KES 75,375", sub: "14 orders" },
        { label: "24 Nov", value: 5680, display: "KES 5,680", sub: "2 orders" },
        { label: "25 Nov", value: 11700, display: "KES 11,700", sub: "1 order" },
        { label: "26 Nov", value: 37890, display: "KES 37,890", sub: "4 orders" },
        { label: "27 Nov", detail: "Black Friday", value: 21100, display: "KES 21,100", sub: "7 orders" },
        { label: "28 Nov", value: 52110, display: "KES 52,110", sub: "7 orders" },
        { label: "29 Nov", value: 44160, display: "KES 44,160", sub: "6 orders" },
        { label: "30 Nov", value: 91125, display: "KES 91,125", sub: "11 orders · best day of the month", highlight: true },
      ],
      note: "The first bar is five days, drawn at its daily average so it compares with the single days. From 24 to 27 November the store took only 14 orders (KES 76,370). Meta’s daily spend averaged KES 4,540 from 9 to 19 November, then KES 2,863 from 20 to 30 November (−37%). Black Friday itself got KES 3,833. Much of Meta’s budget was spent before the sale peak, which is one likely reason for the dip.",
    },
    {
      kind: "table",
      title: "Meta Ads campaigns in November",
      headers: ["Campaign", "Status", "Spend", "Page views", "Cost per view", "Link CTR"],
      rows: [
        ["Black Friday November sale", "Active", "KES 71,413", "7,510", "KES 9.51", "4.05%"],
        ["October sales campaign", "Paused", "KES 28,978", "1,256", "KES 23.07", "2.66%"],
      ],
      total: ["Total", "", "KES 100,391", "8,766", "KES 11.45", "3.72%"],
      note: "The store traced 53 orders worth KES 301,965 to Meta, a return of 3.0x on the spend (calculated). The Black Friday offer cost less than half as much per page view as the older campaign.",
    },
    {
      kind: "table",
      title: "Google Ads campaigns in November",
      headers: ["Campaign", "Spend", "Clicks", "CTR", "Conversions", "Cost per conversion"],
      rows: [
        ["Shopping", "KES 39,299", "5,594", "1.31%", "47.05", "KES 835"],
        ["Search, generic (paused)", "KES 24,440", "1,152", "6.69%", "5.00", "KES 4,888"],
        ["Search, brand", "KES 6,484", "383", "25.62%", "13.00", "KES 499"],
        ["Search, September sales (paused)", "KES 6,756", "215", "8.06%", "2.00", "KES 3,378"],
      ],
      total: ["Total", "KES 76,979", "7,344", "", "67.05", "KES 1,148"],
      note: "Conversions are Google Ads’ own count. The store traced 39 orders worth KES 172,890 to Google Ads, a return of 2.2x on the spend (calculated). Shopping took 51% of the spend. Generic Search cost almost ten times as much per conversion as Brand Search, which mostly catches people already looking for the shop by name.",
    },
    {
      kind: "bars",
      title: "Cash-on-delivery orders still marked Processing",
      bars: [
        { label: "Up to 7 days old", value: 115170, display: "KES 115,170", sub: "12 orders" },
        { label: "8 to 14 days old", value: 147020, display: "KES 147,020", sub: "28 orders" },
        { label: "Older than 14 days", value: 155395, display: "KES 155,395", sub: "39 orders", highlight: true },
      ],
      note: "79 orders worth KES 417,585, about 42% of real sales value, are cash on delivery and not yet marked complete. In all, 80 of the 182 real sales (44%) are cash on delivery. Some of the older orders may be deliveries that never completed, so real sales could end up lower than the headline figure.",
    },
    {
      kind: "steps",
      title: "What the report points to for December",
      items: [
        {
          title: "Hold Meta’s budget through the peak",
          body: "Daily spend fell 37% from 20 November, and the four days up to Black Friday were the quietest stretch of the sale. Keep spend level into the sale days instead of using the budget early.",
        },
        {
          title: "Move Google budget to what converts",
          body: "Brand Search and Shopping cost KES 499 and KES 835 per conversion. Generic Search cost KES 4,888, so it should earn its budget back or be cut.",
        },
        {
          title: "Chase the open cash-on-delivery orders",
          body: "39 orders worth KES 155,395 are more than two weeks old. Confirm each one by phone or WhatsApp, then mark it complete or cancelled.",
        },
        {
          title: "Reconcile Google’s count with the store’s",
          body: "Google Ads reports 67 conversions while the store traced 39 orders to Google Ads. Close that gap so one number can be trusted.",
        },
      ],
      note: "These are recommendations drawn from the November numbers, not results.",
    },
  ],
};
