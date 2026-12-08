import blackFridayWeekCover from "@/assets/case-covers/black-friday-week.webp";
import blackFridayWeekSmall from "@/assets/case-covers/black-friday-week-480.webp";
import novemberSkincareCover from "@/assets/case-covers/november-skincare.webp";
import novemberSkincareSmall from "@/assets/case-covers/november-skincare-480.webp";
import propertyLeadFunnelCover from "@/assets/case-covers/property-lead-funnel.webp";
import propertyCoverSmall from "@/assets/case-covers/property-lead-funnel-480.webp";
import metaGoogleCombinedCover from "@/assets/case-covers/meta-google-combined.webp";
import googleAdsLaunchCover from "@/assets/case-covers/google-ads-launch.webp";
import metaAdsTurnaroundCover from "@/assets/case-covers/meta-ads-turnaround.webp";
import instagramSpikeCover from "@/assets/case-covers/instagram-spike.webp";
import awarenessCampaignsCover from "@/assets/case-covers/awareness-campaigns.webp";
import socialMedia2025Cover from "@/assets/case-covers/social-media-2025.webp";

export interface CaseStudyImage {
  src: string;
  alt: string;
  srcSet?: string;
  caption?: string;
}

// Same source as the blog thumbnails. These are stock photos used for
// illustration, not pictures of the client or the campaign itself.
const unsplash = (id: string, width: number) =>
  `https://images.unsplash.com/photo-${id}?q=80&w=${width}&auto=format&fit=crop`;

export type CaseStudyChannel = "meta" | "google" | "social";

export interface CaseStudySummary {
  /** Anchor on /work/case-studies. */
  id: string;
  tag: string;
  channels: CaseStudyChannel[];
  period: string;
  title: string;
  summary: string;
  stats: { value: string; label: string }[];
  cover: CaseStudyImage;
  /** Supporting photos, when available. The first is shown large. */
  gallery: CaseStudyImage[];
}

/**
 * NEWEST FIRST. Add new case studies at the TOP of this list: the homepage
 * preview and the /work/case-studies page both follow this order.
 */
export const caseStudies: CaseStudySummary[] = [
  {
    id: "black-friday-week",
    channels: ["meta"],
    tag: "Black Friday",
    period: "Nov 2026",
    title: "On Black Friday the Store Took 7 Orders. The Best Day Came Three Days Later.",
    summary:
      "A Kenyan skincare retailer ran a Black Friday offer on Meta in November 2026. The offer was cheap to show, but Meta's daily spend had already slowed 37%, 24 to 27 November was the quietest stretch of the sale week, and the best day of the month came after it. The client is not named, the numbers are real.",
    stats: [
      { value: "7", label: "Orders on Black Friday" },
      { value: "−37%", label: "Meta daily spend from 20 Nov" },
      { value: "KES 91,125", label: "Best day, 30 Nov" },
    ],
    cover: {
      src: blackFridayWeekCover,
      srcSet: `${blackFridayWeekSmall} 480w, ${blackFridayWeekCover} 1200w`,
      alt: "Grey paper sale tags above the words Black Friday on a red background",
    },
    gallery: [
      {
        src: unsplash("1700190827495-f9d8eec1a08c", 1200),
        alt: "Smiling woman on a phone call with her fist raised, stacked parcel boxes and a laptop on a desk",
        caption: "28 to 30 Nov: 24 orders in three days",
      },
      {
        src: unsplash("1758351507026-71ad3645cb43", 800),
        alt: "Cardboard parcel sealed with red fragile tape on a dark table",
        caption: "24 to 27 Nov: 14 orders in four days",
      },
      {
        src: unsplash("1583209814683-c023dd293cc6", 800),
        alt: "Flat lay of unbranded pink skincare tubes, jars, a dropper bottle and a brush on a pale background",
        caption: "Offer cost KES 9.51 a page view",
      },
    ],
  },
  {
    id: "november-skincare",
    channels: ["meta", "google"],
    tag: "E-commerce ads",
    period: "Nov 2026",
    title: "Black Friday and 182 November orders for a Kenyan skincare retailer",
    summary:
      "A Kenyan skincare retailer ran a Black Friday offer on Meta alongside Google Search and Shopping campaigns. The store traced 47.8% of November order value to paid ads.",
    stats: [
      { value: "182", label: "Store orders" },
      { value: "KES 993K", label: "Store order value" },
      { value: "92", label: "Orders traced to ads" },
    ],
    cover: {
      src: novemberSkincareCover,
      srcSet: `${novemberSkincareSmall} 480w, ${novemberSkincareCover} 1200w`,
      alt: "Illustration of unbranded skincare bottles and cream jars on a terracotta counter",
    },
    gallery: [
      {
        src: unsplash("1542992015-4a0b729b1385", 1200),
        alt: "Shop window with a yellow and black sign reading save up to 50% Black Friday",
        caption: "Black Friday was slow; 30 November was the month's best day",
      },
      {
        src: unsplash("1608571423902-eed4a5ad8108", 800),
        alt: "Amber glass dropper bottle on a wooden stand in front of palm leaf shadows",
        caption: "182 real sales in November",
      },
      {
        src: unsplash("1566576721346-d4a3b4eaeb55", 800),
        alt: "Two people handing over a sealed cardboard parcel",
        caption: "80 of them cash on delivery",
      },
    ],
  },
  {
    id: "property-lead-funnel",
    channels: ["meta"],
    tag: "Real estate leads",
    period: "Oct 2026",
    title: "126 Property Enquiries, 14 Hot Buyers: Where Real Estate Leads Get Lost",
    summary:
      "A Kenyan residential developer spent KES 40,101 on Facebook and Instagram ads in October. The ads brought the right people; most of them were lost in the chat. The client is not named, the numbers are real.",
    stats: [
      { value: "126", label: "Enquiries" },
      { value: "14", label: "Hot buyers" },
      { value: "KES 2,864", label: "Per hot buyer" },
    ],
    cover: {
      src: propertyLeadFunnelCover,
      srcSet: `${propertyCoverSmall} 480w, ${propertyLeadFunnelCover} 840w`,
      alt: "Modern white two-storey house with large windows beside a swimming pool",
    },
    gallery: [
      {
        src: unsplash("1611746872915-64382b5c76da", 1200),
        alt: "Phone screen showing a folder of messaging apps including WhatsApp",
        caption: "Every enquiry started as a chat",
      },
      {
        src: unsplash("1560518883-ce09059eeffa", 800),
        alt: "House keys lying next to a small model house on a wooden table",
        caption: "14 serious buyers in one month",
      },
      {
        src: unsplash("1563986768609-322da13575f3", 800),
        alt: "Person replying to messages on a phone while working on a laptop",
        caption: "Fast replies that end in a site-visit question",
      },
    ],
  },
  {
    id: "meta-google-combined",
    channels: ["meta", "google"],
    tag: "Paid media",
    period: "Aug to Oct 2026",
    title: "Meta Ads and Google Ads Case Study: KES 5.43M in Attributed Revenue",
    summary:
      "One Kenyan beauty retailer, two ad platforms, one monthly report. Meta Ads created the demand, Google Ads caught the people already searching. The client is not named, the numbers are real.",
    stats: [
      { value: "KES 5.43M", label: "Tracked revenue" },
      { value: "26.4x", label: "Blended return on ad spend" },
      { value: "938", label: "Tracked orders" },
    ],
    cover: {
      src: metaGoogleCombinedCover,
      alt: "Desk seen from above with several laptops, phones and notebooks in use",
    },
    gallery: [
      {
        src: unsplash("1504868584819-f8e8b4b6d7e3", 1200),
        alt: "Laptop on a sofa showing a report with bar charts, a map and a ring chart",
        caption: "Both platforms in one monthly report",
      },
      {
        src: unsplash("1512941937669-90a1b58e7e9c", 800),
        alt: "Phone home screen showing Google Maps, Instagram, Facebook and other apps",
        caption: "Meta for demand, Google for intent",
      },
      {
        src: unsplash("1556155092-490a1ba16284", 800),
        alt: "Person at a laptop reviewing a list of transactions",
        caption: "938 tracked orders",
      },
    ],
  },
  {
    id: "google-ads-launch",
    channels: ["google"],
    tag: "Paid search",
    period: "Aug to Oct 2026",
    title: "Google Ads Case Study in Kenya: From Zero to KES 1.94M",
    summary:
      "The Kenyan business had never run Google Ads. I launched Search ads first, then Shopping ads, and tracked every order back to the campaign that drove it. The client is not named, the numbers are real.",
    stats: [
      { value: "KES 1.94M", label: "Tracked revenue" },
      { value: "15.5x", label: "Return on ad spend" },
      { value: "339", label: "Tracked orders" },
    ],
    cover: {
      src: googleAdsLaunchCover,
      alt: "The Google logo as a multicoloured neon sign on a dark wall",
    },
    gallery: [
      {
        src: unsplash("1477013743164-ffc3a5e556da", 1200),
        alt: "Phone showing a Google search results page",
        caption: "Search: in front of buyers who are already looking",
      },
      {
        src: unsplash("1522204523234-8729aa6e3d5f", 800),
        alt: "Hands browsing an online shop on a tablet, surrounded by plants",
        caption: "Shopping ads: 139 orders",
      },
      {
        src: unsplash("1551288049-bebda4e38f71", 800),
        alt: "Dark analytics dashboard with bar and line charts",
        caption: "Every order tracked",
      },
    ],
  },
  {
    id: "meta-ads-turnaround",
    channels: ["meta"],
    tag: "Paid media",
    period: "Jul to Oct 2026",
    title: "Meta Ads Case Study: KES 5.33M in Attributed Revenue for a Nairobi Beauty Retailer",
    summary:
      "The account was running Meta ads with no conversion tracking and no campaign structure. I rebuilt it around tracked, offer-specific sales campaigns. The client is not named, the numbers are real.",
    stats: [
      { value: "KES 5.33M", label: "Revenue attributed by Meta" },
      { value: "41.3x", label: "Return on ad spend" },
      { value: "953", label: "Tracked purchases" },
    ],
    cover: {
      src: metaAdsTurnaroundCover,
      alt: "Makeup brushes, lipstick, mascara and powder compacts laid out on a beige surface",
    },
    gallery: [
      {
        src: unsplash("1460925895917-afdab827c52f", 1200),
        alt: "Laptop showing an analytics dashboard with charts and traffic figures",
        caption: "Measurement first: every purchase tracked back to its campaign",
      },
      {
        src: unsplash("1607083206968-13611e3d76db", 800),
        alt: "Red sale tags scattered on a dark surface",
        caption: "One clear offer per campaign",
      },
      {
        src: unsplash("1563013544-824ae1b704d3", 800),
        alt: "Person holding a bank card while shopping on a laptop",
        caption: "953 tracked purchases",
      },
    ],
  },
  {
    id: "instagram-spike",
    channels: ["social"],
    tag: "Instagram",
    period: "Sep 2026",
    title: "577,300 views in one week: an Instagram spike for a skincare clinic",
    summary:
      "The Instagram account of a Nairobi skincare clinic went from about 52,700 views a week to 577,300 in one. Here is what the spike brought in, what stayed afterwards and what faded.",
    stats: [
      { value: "577,300", label: "Views in one week" },
      { value: "239,000", label: "People reached" },
      { value: "345", label: "New followers that week" },
    ],
    cover: {
      src: instagramSpikeCover,
      alt: "Therapist brushing a clay mask onto the face of a client during a facial",
    },
    gallery: [
      {
        src: unsplash("1611162616305-c69b3fa7fbe0", 1200),
        alt: "Instagram logo as a glossy 3D icon on a pink background",
        caption: "577,300 views in a single week",
      },
      {
        src: unsplash("1616394584738-fc6e612e71b9", 800),
        alt: "Client with a white face mask being applied in a treatment room",
        caption: "345 new followers",
      },
      {
        src: unsplash("1515377905703-c4788e51af15", 800),
        alt: "Hands dripping serum from a small amber bottle",
        caption: "Link clicks up six-fold",
      },
    ],
  },
  {
    id: "awareness-campaigns",
    channels: ["meta"],
    tag: "Brand awareness",
    period: "Aug to Oct 2026",
    title: "514,000 people reached for KES 8,255: awareness on a small budget",
    summary:
      "Four small reach campaigns ran beside the sales campaigns of a beauty retailer: a creator collaboration, two launches and an in-store push. What they bought, and what they did not.",
    stats: [
      { value: "513,902", label: "People reached" },
      { value: "KES 8,255", label: "Total spend" },
      { value: "KES 13.67", label: "Per 1,000 impressions" },
    ],
    cover: {
      src: awarenessCampaignsCover,
      alt: "City square surrounded by large illuminated advertising billboards",
    },
    gallery: [
      {
        src: unsplash("1483985988355-763728e1935b", 1200),
        alt: "Woman in sunglasses carrying several shopping bags",
        caption: "Reach first, so the sales campaigns land on warm audiences",
      },
      {
        src: unsplash("1441986300917-64674bd600d8", 800),
        alt: "Interior of a clothing shop with shelves and hanging rails",
        caption: "In-store awareness: 85,052 reached",
      },
      {
        src: unsplash("1472851294608-062f824d29cc", 800),
        alt: "Open sign hanging in a shop window",
        caption: "KES 13.67 per 1,000 impressions",
      },
    ],
  },
  {
    id: "social-media-2025",
    channels: ["social"],
    tag: "Social media",
    period: "2025",
    title: "A full year of video-first social media",
    summary:
      "A year-long campaign across TikTok, Instagram and Facebook: 336 pieces of content, built around video, driving awareness, engagement and leads.",
    stats: [
      { value: "4M", label: "TikTok video views" },
      { value: "2.5M", label: "Instagram video views" },
      { value: "336", label: "Pieces of content" },
    ],
    cover: {
      src: socialMedia2025Cover,
      alt: "Smartphone on a tripod recording a video",
    },
    gallery: [
      {
        src: unsplash("1574717024653-61fd2cf4d44d", 1200),
        alt: "Video editing timeline with clips and audio tracks on a screen",
        caption: "142 videos planned, shot and edited",
      },
      {
        src: unsplash("1611262588024-d12430b98920", 800),
        alt: "Instagram logo as a glossy 3D icon on a dark background",
        caption: "Instagram: 2.5M video views",
      },
      {
        src: unsplash("1432888622747-4eb9a8efeb07", 800),
        alt: "Phone showing the Facebook login screen next to letter tiles spelling social media",
        caption: "Facebook: 4.8M views",
      },
    ],
  },
];

export const socialStats = [
  { value: "704K", label: "Instagram Reach" },
  { value: "336", label: "Pieces of Content Published" },
  { value: "104K", label: "Top Single Video Views (TikTok)" },
  { value: "4M", label: "Total TikTok Video Views" },
  { value: "2.5M", label: "Total Instagram Video Views" },
];

export const socialPlatforms = [
  {
    name: "TikTok",
    subtitle: "Brand Awareness Champion",
    accentVar: "--tiktok",
    metrics: [
      { text: "4M total video views", bold: true },
      { text: "16K profile views", bold: false },
      { text: "230K total likes", bold: true },
      { text: "2.1K comments", bold: false },
      { text: "5.4K shares", bold: false },
    ],
    topVideo: "103.9K views, 321+ hours total play time, 10.67s avg watch time, 9.1% full-video completion rate",
    insight: "Best platform for viral reach and watch time. Video content averaged 6–8% engagement rate.",
  },
  {
    name: "Instagram",
    subtitle: "Lead Generation Powerhouse",
    accentVar: "--instagram",
    metrics: [
      { text: "2.5M total video views", bold: true },
      { text: "322.9% views growth", bold: true },
      { text: "173.4% link clicks growth", bold: true },
      { text: "18.6K link clicks", bold: false },
      { text: "32.1K profile visits (↑78.4%)", bold: false },
      { text: "16.2K content interactions (↑100%)", bold: false },
      { text: "4.1K new followers", bold: false },
    ],
    topVideo: "92,631 views reaching 31,988 users — 375 likes, 188 saves, 96 shares, 62 comments",
    insight: "Strongest platform for high-intent traffic and lead generation.",
  },
  {
    name: "Facebook",
    subtitle: "Steady Supplemental Channel",
    accentVar: "--facebook",
    metrics: [
      { text: "4.8M total views", bold: true },
      { text: "15.8K link clicks (↑2.3%)", bold: false },
      { text: "16.9K page visits", bold: false },
      { text: "6.1K content interactions (↑9.3%)", bold: false },
      { text: "816 new followers (↑6%)", bold: false },
    ],
    topVideo: null as string | null,
    insight: "Reliable channel for consistent audience touchpoints and link sharing.",
  },
];
