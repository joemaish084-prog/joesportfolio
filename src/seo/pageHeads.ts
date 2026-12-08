import { blogSummaries as blogPosts } from "@/data/blogSummaries";
import type { BlogPost } from "@/data/blogPosts";
import { agencyOrganization } from "./agencyHeads";
import { blogHubs, getHubPosts, getPrimaryHubForPost, type BlogHub } from "@/data/blogHubs";
import type { ServicePage } from "@/data/servicePages";
import type { Brand } from "@/data/brands";
import { freeAdsCheckup } from "@/data/freeAdsCheckup";
import { CALCULATOR_FAQS, CALCULATOR_INTRO, CALCULATOR_PATH, CALCULATOR_TITLE } from "@/data/adCalculatorContent";

import { SITE_URL, STATIC_HEADS, canonicalUrl, absoluteUrl, ogCardImage, type PageHead } from "./heads";
import { portfolioPerson as person } from "./portfolioPerson";

const blogPath = "/agency/blog";
const publisher = {
  "@type": "Organization",
  "@id": agencyOrganization["@id"],
  name: agencyOrganization.name,
  url: agencyOrganization.url,
  logo: agencyOrganization.logo,
};

const breadcrumbs = (items: { name: string; path: string }[]) => ({
  "@type": "BreadcrumbList",
  itemListElement: items.map((item, i) => ({
    "@type": "ListItem",
    position: i + 1,
    name: item.name,
    item: canonicalUrl(item.path),
  })),
});

// --------------------------------------------------------------- dynamic pages

export function brandHead(brand: Brand): PageHead {
  const path = `/work/branding/${brand.slug}`;
  const { seo } = brand;
  return {
    title: seo.title,
    description: seo.description,
    ogTitle: `${brand.name} ${seo.workType.toLowerCase()} by Joseph Maina`,
    path,
    ...ogCardImage(path, `${brand.name} ${seo.workType.toLowerCase()} by Joseph Maina`),
    jsonLd: [
      {
        "@context": "https://schema.org",
        "@type": "CreativeWork",
        name: `${brand.name} ${seo.workType}`,
        headline: brand.tagline,
        description: brand.brief,
        url: canonicalUrl(path),
        genre: seo.workType,
        keywords: seo.keywords.join(", "),
        dateCreated: brand.year,
        inLanguage: "en-KE",
        creator: person,
        about: { "@type": "Thing", name: brand.name, description: brand.sector },
        image: brand.posts.map((p) => ({
          "@type": "ImageObject",
          contentUrl: absoluteUrl(p.image),
          name: `${brand.name} ${seo.workType.toLowerCase()}: ${p.title}`,
          creator: person,
          creditText: "Design by Joseph Maina",
          // Per /terms, deliverables belong to the client once paid. license/acquireLicensePage
          // are deliberately omitted: client artwork is not offered for licensing.
          copyrightNotice: `© ${brand.year} ${brand.name}`,
        })),
        isPartOf: { "@type": "CollectionPage", name: "Brand identity portfolio", url: canonicalUrl("/work/branding") },
      },
      {
        "@context": "https://schema.org",
        ...breadcrumbs([
          { name: "Home", path: "/" },
          { name: "Branding", path: "/work/branding" },
          { name: brand.name, path },
        ]),
      },
    ],
  };
}

export function brandingIndexHead(brands: Brand[]): PageHead {
  const head = STATIC_HEADS.workBranding;
  return {
    ...head,
    jsonLd: [
      {
        "@context": "https://schema.org",
        "@type": "CollectionPage",
        name: "Brand identity and media kit portfolio",
        description: head.description,
        url: canonicalUrl(head.path),
        author: person,
        mainEntity: {
          "@type": "ItemList",
          itemListElement: brands.map((b, i) => ({
            "@type": "ListItem",
            position: i + 1,
            name: `${b.name} ${b.seo.workType.toLowerCase()}`,
            url: canonicalUrl(`/work/branding/${b.slug}`),
          })),
        },
      },
      {
        "@context": "https://schema.org",
        ...breadcrumbs([
          { name: "Home", path: "/" },
          { name: "Branding", path: head.path },
        ]),
      },
    ],
  };
}

export function blogIndexHead(): PageHead {
  const path = blogPath;
  return {
    title: "Digital Marketing Blog for Kenyan Businesses | JM Marketing",
    description:
      "Practical guides for Kenyan brands: Shopify stores, SEO, Meta Ads, Google Ads, TikTok strategy and campaign case studies, organised by topic.",
    ogDescription: "Shopify stores, SEO, Meta Ads, Google Ads, TikTok strategy and campaign case studies for Kenyan brands.",
    path,
    ...ogCardImage(path, "Joseph Maina's digital marketing blog for Kenyan brands"),
    jsonLd: [
      {
        "@context": "https://schema.org",
        "@type": "Blog",
        "@id": `${canonicalUrl(path)}#blog`,
        name: "JM Marketing Blog",
        url: canonicalUrl(path),
        publisher,
        blogPost: blogPosts.map((p) => ({
          "@type": "BlogPosting",
          headline: p.title,
          description: p.excerpt,
          datePublished: p.date,
          author: { "@type": "Person", "@id": person["@id"], name: person.name, url: person.url },
          url: canonicalUrl(`/agency/blog/${p.slug}`),
        })),
      },
      {
        "@context": "https://schema.org",
        "@type": "ItemList",
        name: "Blog topic hubs",
        itemListElement: blogHubs.map((h, i) => ({
          "@type": "ListItem",
          position: i + 1,
          name: h.name,
          url: canonicalUrl(`/agency/blog/topics/${h.slug}`),
        })),
      },
    ],
  };
}

export function blogHubHead(hub: BlogHub): PageHead {
  const path = `/agency/blog/topics/${hub.slug}`;
  const posts = getHubPosts(hub);
  return {
    title: `${hub.metaTitle} | Joseph Maina`,
    ogTitle: hub.metaTitle,
    description: hub.metaDescription,
    path,
    ...ogCardImage(path, `${hub.name} guides by Joseph Maina`),
    jsonLd: [
      {
        "@context": "https://schema.org",
        "@type": "CollectionPage",
        name: hub.metaTitle,
        description: hub.metaDescription,
        url: canonicalUrl(path),
        mainEntity: {
          "@type": "ItemList",
          itemListElement: posts.map((p, i) => ({
            "@type": "ListItem",
            position: i + 1,
            name: p.title,
            url: canonicalUrl(`/agency/blog/${p.slug}`),
          })),
        },
      },
      {
        "@context": "https://schema.org",
        ...breadcrumbs([
          { name: "Blog", path: "/agency/blog" },
          { name: hub.name, path },
        ]),
      },
    ],
  };
}

export function blogPostHead(post: BlogPost): PageHead {
  const path = `/agency/blog/${post.slug}`;
  const url = canonicalUrl(path);
  const primaryHub = getPrimaryHubForPost(post.slug);
  return {
    title: `${post.metaTitle} | Joseph Maina`,
    ogTitle: post.metaTitle,
    description: post.metaDescription,
    path,
    ogType: "article",
    ...ogCardImage(path, post.title),
    jsonLd: [
      {
        "@context": "https://schema.org",
        "@type": "BlogPosting",
        headline: post.title,
        description: post.metaDescription,
        image: absoluteUrl(post.thumbnail),
        datePublished: post.date,
        author: person,
        publisher,
        isPartOf: { "@id": `${canonicalUrl(blogPath)}#blog` },
        mainEntityOfPage: { "@type": "WebPage", "@id": url },
        articleSection: primaryHub?.name ?? post.category,
      },
      {
        "@context": "https://schema.org",
        ...breadcrumbs([
          { name: "Blog", path: "/agency/blog" },
          ...(primaryHub ? [{ name: primaryHub.name, path: `/agency/blog/topics/${primaryHub.slug}` }] : []),
          { name: post.title, path },
        ]),
      },
    ],
  };
}

export function serviceHead(page: ServicePage, hero?: { src: string; alt: string; caption: string; width: number; height: number }): PageHead {
  const path = `/agency/${page.slug}`;
  const priceValue = page.price.value ?? Number(page.price.amount.match(/[\d,]+/)?.[0].replace(/,/g, "") ?? NaN);
  const faqs = page.faqs
    // Unanswered questions must not reach structured data.
    .filter((f) => !f.a.includes("[CONFIRM]"))
    .map((f) => ({
      "@type": "Question",
      name: f.q,
      acceptedAnswer: { "@type": "Answer", text: f.a },
    }));

  return {
    title: page.metaTitle,
    description: page.metaDescription,
    path,
    noindex: page.draft,
    ...ogCardImage(path, page.name),
    jsonLd: [
      agencyOrganization,
      {
        "@context": "https://schema.org",
        "@type": "Service",
        "@id": `${canonicalUrl(path)}#service`,
        name: page.name,
        description: page.metaDescription,
        url: canonicalUrl(path),
        serviceType: page.navLabel,
        areaServed: page.areaServed ?? { "@type": "Country", name: "Kenya" },
        provider: { "@id": agencyOrganization["@id"] },
        mainEntityOfPage: { "@id": `${canonicalUrl(path)}#webpage` },
        offers: {
          "@type": "Offer",
          // Preserve "from" and monthly billing without putting display copy in a numeric price field.
          ...(Number.isFinite(priceValue) ? { priceSpecification: {
            "@type": "UnitPriceSpecification",
            [page.price.amount.startsWith("From ") ? "minPrice" : "price"]:
              priceValue,
            priceCurrency: "KES",
            ...(page.price.amount.includes("/month") ? { unitText: "month" } : {}),
          } } : {}),
          description: `${page.price.amount}. ${page.price.note}`,
        },
      },
      {
        "@context": "https://schema.org", "@type": "WebPage",
        "@id": `${canonicalUrl(path)}#webpage`,
        name: page.metaTitle, description: page.metaDescription, url: canonicalUrl(path),
        mainEntity: { "@id": `${canonicalUrl(path)}#service` },
        ...(hero && { primaryImageOfPage: {
          "@type": "ImageObject",
          contentUrl: absoluteUrl(hero.src),
          name: hero.alt,
          caption: hero.caption,
          width: hero.width,
          height: hero.height,
        } }),
        isPartOf: { "@id": `${SITE_URL}/agency/services#webpage` },
      },
      ...(faqs.length > 0 ? [{ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: faqs }] : []),
      {
        "@context": "https://schema.org",
        ...breadcrumbs([
          { name: "Agency", path: "/" },
          { name: "Services", path: "/agency/services" },
          { name: page.navLabel, path },
        ]),
      },
    ],
  };
}

export function freeAdsCheckupHead(): PageHead {
  const { path } = freeAdsCheckup;
  return {
    title: freeAdsCheckup.metaTitle,
    ogTitle: freeAdsCheckup.headline,
    description: freeAdsCheckup.metaDescription,
    path,
    ...ogCardImage(path, freeAdsCheckup.headline),
    jsonLd: [
      agencyOrganization,
      {
        "@context": "https://schema.org",
        "@type": "Offer",
        name: freeAdsCheckup.label,
        url: canonicalUrl(path),
        price: 0,
        priceCurrency: "KES",
        areaServed: "Kenya",
        offeredBy: { "@id": agencyOrganization["@id"] },
      },
      {
        "@context": "https://schema.org",
        "@type": "FAQPage",
        mainEntity: freeAdsCheckup.faqs.map((f) => ({
          "@type": "Question",
          name: f.q,
          acceptedAnswer: { "@type": "Answer", text: f.a },
        })),
      },
    ],
  };
}

export function calculatorHead(): PageHead {
  const path = CALCULATOR_PATH;
  return {
    title: `${CALCULATOR_TITLE} | Joseph Maina`,
    ogTitle: CALCULATOR_TITLE,
    description:
      "Free ad budget calculator for Kenyan businesses. Find a sales target from your planned spend, or forecast Meta and Google Ads results using your campaign figures.",
    ogDescription: CALCULATOR_INTRO,
    path,
    ...ogCardImage(path, CALCULATOR_TITLE),
    jsonLd: [
      {
        "@context": "https://schema.org",
        "@type": "WebApplication",
        name: CALCULATOR_TITLE,
        url: canonicalUrl(path),
        description: CALCULATOR_INTRO,
        applicationCategory: "BusinessApplication",
        operatingSystem: "Any",
        isAccessibleForFree: true,
        offers: { "@type": "Offer", price: "0", priceCurrency: "KES" },
        author: person,
      },
      {
        "@context": "https://schema.org",
        "@type": "FAQPage",
        mainEntity: CALCULATOR_FAQS.map((f) => ({
          "@type": "Question",
          name: f.q,
          acceptedAnswer: { "@type": "Answer", text: f.a },
        })),
      },
      {
        "@context": "https://schema.org",
        ...breadcrumbs([
          { name: "Agency", path: "/" },
          { name: "Ad Budget Calculator", path },
        ]),
      },
    ],
  };
}
