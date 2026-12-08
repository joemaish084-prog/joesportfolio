import { STATIC_HEADS, type PageHead } from "@/seo/heads";
/* eslint-disable react-refresh/only-export-components -- build-time module, never hot-reloaded */
import { Suspense, type ReactNode } from "react";
import { renderToStaticMarkup, renderToString } from "react-dom/server";
import { Route, Routes } from "react-router-dom";
import { StaticRouter } from "react-router-dom/server.js";
import { shopifyProject } from "@/data/shopify";
import { caseStudies } from "@/data/caseStudies";
import AgencyBlog from "@/pages/AgencyBlog";
import AgencyBlogHub from "@/pages/AgencyBlogHub";
import Agency from "@/pages/Agency";
import AgencyHome from "@/pages/AgencyHome";
import AgencyResults from "@/pages/AgencyResults";
import AgencyCaseStudies from "@/pages/AgencyCaseStudies";
import Index from "@/pages/Index";
import { AgencyServiceContent } from "@/pages/AgencyService";
import { getServiceVisuals } from "@/data/serviceVisuals";
import { agencyPages, type AgencyPageKey } from "@/data/agencyPages";
import { agencyCaseStudiesHead, agencyHead, agencyOverviewHead, agencySocialCards } from "@/seo/agencyHeads";
import { HelmetProvider } from "react-helmet-async";
import { ThemeProvider } from "next-themes";
import { blogPosts, AUTHOR, type BlogPost } from "@/data/blogPosts";
import type { BlogSummary } from "@/data/blogSummaries";
import { blogHubs, getHubPosts, getRelatedByHub, getPrimaryHubForPost } from "@/data/blogHubs";
import { getLiveServicePages, servicePages } from "@/data/servicePages";
import { getServiceForPost, serviceLinkLabel } from "@/data/postServices";
import { brands, type Brand } from "@/data/brands";
import { designs } from "@/data/designs";
import { mockups } from "@/data/mockups";
import { shortVideos, longVideos } from "@/data/videos";
import { faqs } from "@/data/faqs";
import {
  blogHubHead,
  blogIndexHead,
  blogPostHead,
  brandHead,
  brandingIndexHead,
  calculatorHead,
  freeAdsCheckupHead,
  serviceHead,
} from "@/seo/pageHeads";
import FreeAdsCheckup from "@/pages/FreeAdsCheckup";
import { freeAdsCheckup } from "@/data/freeAdsCheckup";
import {
  CALCULATOR_FAQS,
  CALCULATOR_INTRO,
  CALCULATOR_METHOD,
  CALCULATOR_READING,
  CALCULATOR_TITLE,
} from "@/data/adCalculatorContent";

/**
 * Build-time only. scripts/prerender.mjs bundles this file and writes one HTML
 * file per route, so pages are readable without JavaScript. The browser never
 * loads it: the React app replaces #root as soon as it mounts.
 */

import { InfographicStatic } from "@/components/blog/InfographicStatic";
import type { OgCard } from "@/prerender/ogCard";

export { SITE_URL, headTags, ogCardPath } from "@/seo/heads";
export { renderOgCard } from "@/prerender/ogCard";

export interface PrerenderRoute {
  path: string;
  head: PageHead;
  /** Markup placed in #root, readable before JavaScript loads. */
  body?: string;
  criticalMedia?: string;
  noScriptBody?: string;
  /** Text for the generated social card at /og/<path>.png (see ogCardImage). */
  card?: OgCard;
  sitemap?: { priority: number; changefreq: "weekly" | "monthly" | "yearly"; lastmod?: string };
}

// ------------------------------------------------------------------- markup

const NAV = [
  { href: "/", label: "Home" },
  { href: "/portfolio", label: "Portfolio" },
  { href: "/agency/services", label: "Agency Services" },
  { href: "/agency/results", label: "Agency Results" },
  { href: "/agency/pricing", label: "Agency Pricing" },
  { href: "/agency/contact", label: "Contact the Agency" },
  { href: "/agency/blog", label: "Blog" },
  { href: "/work/case-studies", label: "Case Studies" },
  { href: "/work/videos", label: "Videos" },
  { href: "/work/design", label: "Design" },
  { href: "/work/branding", label: "Branding" },
  { href: "/work/mockups", label: "Mockups" },
];

function Shell({ children, contentTag: Content = "main" }: { children: ReactNode; contentTag?: "main" | "div" }) {
  return (
    <div
      data-prerender=""
      style={{
        maxWidth: 880,
        margin: "0 auto",
        padding: 24,
        fontFamily: "system-ui,-apple-system,sans-serif",
        lineHeight: 1.6,
      }}
    >
      <nav aria-label="Main">
        {NAV.map((item, i) => (
          <span key={item.href}>
            {i > 0 && " · "}
            <a href={item.href}>{item.label}</a>
          </span>
        ))}
      </nav>
      <nav aria-label="Services">
        Services:{" "}
        {getLiveServicePages().map((page, i) => (
          <span key={page.slug}>
            {i > 0 && " · "}
            <a href={`/agency/${page.slug}`}>{page.name}</a>
          </span>
        ))}
      </nav>
      <Content>{children}</Content>
      <footer>
        <p>
          Joseph Maina · Digital Marketing Specialist · Nairobi, Kenya ·{" "}
          <a href="mailto:joemaish084@gmail.com">joemaish084@gmail.com</a> · WhatsApp{" "}
          <a href="https://wa.me/254704700160">+254 704 700 160</a>
        </p>
      </footer>
    </div>
  );
}

const PostLink = ({ post }: { post: BlogSummary }) => (
  <li>
    <a href={`/agency/blog/${post.slug}`}>{post.title}</a> — {post.excerpt}
  </li>
);

function SimplePage({ head, children }: { head: PageHead; children?: ReactNode }) {
  return (
    <Shell>
      <h1>{head.ogTitle ?? head.title}</h1>
      <p>{head.description}</p>
      {children}
    </Shell>
  );
}

function PostPage({ post }: { post: BlogPost }) {
  const hub = getPrimaryHubForPost(post.slug);
  const service = getServiceForPost(post.slug, hub?.service.pageSlug);
  return (
    <Shell>
      <article>
        <p>
          <a href="/agency/blog">Blog</a>
          {hub && (
            <>
              {" › "}
              <a href={`/agency/blog/topics/${hub.slug}`}>{hub.name}</a>
            </>
          )}
        </p>
        <h1>{post.title}</h1>
        <p>
          By {AUTHOR} · <time dateTime={post.date}>{post.dateLabel}</time> · {post.readTime}
        </p>
        <img src={post.thumbnail} alt={post.thumbnailAlt} width={800} />
        <p>{post.intro}</p>
        {post.sections.map((section) => (
          <section key={section.id} id={section.id}>
            <h2>{section.heading}</h2>
            {section.paragraphs.map((p, i) => (
              <p key={i}>{p}</p>
            ))}
            {section.infographic && <InfographicStatic graphic={section.infographic} />}
            {section.list && (
              <ul>
                {section.list.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            )}
            {section.table && (
              <table>
                <thead>
                  <tr>
                    {section.table.headers.map((header) => (
                      <th key={header}>{header}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {section.table.rows.map((row) => (
                    <tr key={row.join("|")}>
                      {row.map((cell, i) => (
                        <td key={i}>{cell}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            {section.callout && <p>{section.callout}</p>}
            {section.sources && (
              <>
                <p>Sources and further reading</p>
                <ul>
                  {section.sources.map((source) => (
                    <li key={source.href}>
                      <a href={source.href} target="_blank" rel="noopener noreferrer">
                        {source.label}
                      </a>
                    </li>
                  ))}
                </ul>
              </>
            )}
            {section.image && (
              <figure>
                <img src={section.image.src} alt={section.image.alt} width={section.image.width ?? 800} height={section.image.height} loading="lazy" />
                {section.image.caption && <figcaption>{section.image.caption}</figcaption>}
              </figure>
            )}
          </section>
        ))}
      </article>
      {service && (
        <aside>
          <h2>Related service: {service.name}</h2>
          <p>{service.standfirst}</p>
          <p>
            <a href={`/agency/${service.slug}`}>{serviceLinkLabel(service)}</a>
          </p>
        </aside>
      )}
      {hub && (
        <aside>
          <h2>{hub.cta.heading}</h2>
          <p>{hub.cta.body}</p>
          <p>
            <a href={hub.cta.href}>{hub.cta.label}</a>
          </p>
        </aside>
      )}
      <h2>Related articles</h2>
      <ul>
        {getRelatedByHub(post.slug).map((p) => (
          <PostLink key={p.slug} post={p} />
        ))}
      </ul>
    </Shell>
  );
}


function BrandPageBody({ brand }: { brand: Brand }) {
  return (
    <Shell>
      <p>
        <a href="/work/branding">Branding</a> › {brand.name}
      </p>
      <h1>
        {brand.name} {brand.seo.workType.toLowerCase()}
      </h1>
      <p>{brand.tagline}</p>
      <p>
        {brand.sector} · {brand.year} · {brand.scope.join(", ")}
      </p>
      <h2>The brief</h2>
      <p>{brand.brief}</p>
      <h2>What I did</h2>
      <ol>
        {brand.approach.map((p, i) => (
          <li key={i}>{p}</li>
        ))}
      </ol>
      {brand.logoStages.some((stage) => stage.image) && <>
        <h2>Logo variations</h2>
        {brand.logoStages.map((stage) => stage.image && <figure key={stage.label}>
          <img src={stage.image} alt={`${brand.name} logo: ${stage.label}`} width={984} height={384} loading="lazy" />
          <figcaption>{stage.label}</figcaption>
        </figure>)}
      </>}
      <h2>Colour palette</h2>
      <ul>
        {brand.palette.map((c) => (
          <li key={c.hex}>
            {c.name} ({c.hex}): {c.role}
          </li>
        ))}
      </ul>
      <h2>Typography</h2>
      <ul>
        {brand.fonts.map((f) => (
          <li key={f.name}>
            {f.name}: {f.role}
          </li>
        ))}
      </ul>
      <h2>Templates</h2>
      <ul>
        {brand.templates.map((t) => (
          <li key={t.name}>
            {t.name}: {t.description}
          </li>
        ))}
      </ul>
      <h2>The work</h2>
      {brand.posts.map((p) => (
        <figure key={p.title}>
          <img src={p.thumb} alt={`${brand.name} ${brand.seo.workType.toLowerCase()}: ${p.title}`} width={540} height={675} loading="lazy" />
          <figcaption>
            {p.title} · {p.template}
          </figcaption>
        </figure>
      ))}
      <p>
        {mockups.some((item) => item.brandSlug === brand.slug) && <><a href={`/work/mockups?brand=${brand.slug}`}>See more mockups for {brand.name}</a> · </>}
        {brand.contact.instagramUrl && <><a href={brand.contact.instagramUrl} target="_blank" rel="noopener noreferrer">Visit {brand.name} on Instagram</a> · </>}
        <a href="/work/branding">More brand identity and media kit work</a> · <a href="/agency/contact">Start a project</a>
      </p>
    </Shell>
  );
}

const html = (node: ReactNode) => renderToStaticMarkup(<>{node}</>);

function renderPrimary(location: string, page: ReactNode) {
  return renderToString(
    <HelmetProvider>
      <ThemeProvider attribute="class" defaultTheme="dark" enableSystem={false}>
        <StaticRouter location={location}>
          <Suspense fallback={null}>{page}</Suspense>
        </StaticRouter>
      </ThemeProvider>
    </HelmetProvider>,
  );
}

const newest = (posts: { date: string }[]) => posts.map((p) => p.date).sort().pop();

// -------------------------------------------------------------------- routes

export function getPrerenderRoutes(): PrerenderRoute[] {
  const routes: PrerenderRoute[] = [
    {
      path: "/",
      head: agencyHead("home"),
      body: renderPrimary("/", <AgencyHome />),
      card: { eyebrow: "Digital Marketing Agency", title: "Make your marketing bring in more sales.", cta: "Book a Free Audit" },
      sitemap: { priority: 1, changefreq: "monthly" },
    },
    {
      path: "/portfolio",
      head: STATIC_HEADS.portfolio,
      card: { eyebrow: "Portfolio", title: "Selected work by Joseph Maina", meta: "Campaign results, creative work and storefronts", cta: "Explore the portfolio" },
      body: renderPrimary("/portfolio", <Index />),
      noScriptBody: html(
        <Shell contentTag="div">
          <section id="shopify">
            <h2>{shopifyProject.name}</h2>
            <p>{shopifyProject.description}</p>
            <a href={shopifyProject.url}>Visit the live store</a>
          </section>
          <p>I'm Joseph Maina, a digital marketing specialist in Nairobi, Kenya, and the founder of JM Marketing. I help Kenyan brands generate more leads, sales and visibility through paid media, SEO and content.</p>
          <p><a href="/agency/contact">Book a Free Strategy Call</a></p>
          <h2>Services</h2>
          <ul>{servicePages.map((page) => <li key={page.slug}><a href={page.draft ? "/agency/services" : `/agency/${page.slug}`}>{page.name}</a> — {page.standfirst}</li>)}</ul>
          <h2>Portfolio</h2>
          <ul>{NAV.filter((item) => item.href.startsWith("/work/")).map((item) => <li key={item.href}><a href={item.href}>{item.label}</a></li>)}</ul>
          <h2>Recent case studies and insights</h2>
          <ul>{blogPosts.slice(0, 6).map((post) => <PostLink key={post.slug} post={post} />)}</ul>
          <h2>Frequently asked questions</h2>
          {faqs.map(({ question, answer }) => <section key={question}><h3>{question}</h3><p>{answer}</p></section>)}
        </Shell>
      ),
      sitemap: { priority: 0.9, changefreq: "monthly" },
    },
    {
      path: agencyOverviewHead.path,
      head: agencyOverviewHead,
      body: html(<HelmetProvider><StaticRouter location={agencyOverviewHead.path}><Agency /></StaticRouter></HelmetProvider>),
      sitemap: { priority: 0.7, changefreq: "monthly" },
    },
    ...(Object.entries(agencyPages) as [AgencyPageKey, (typeof agencyPages)[AgencyPageKey]][]).filter(([key]) => key !== "home").map(([key, page]) => ({
      path: page.path,
      head: agencyHead(key),
      card: key !== "home" && key !== "contact" ? agencySocialCards[key] : undefined,
      body: key === "results"
        ? renderPrimary(page.path, <AgencyResults />)
        : html(<HelmetProvider><StaticRouter location={page.path}><Agency pageKey={key} /></StaticRouter></HelmetProvider>),
      sitemap: { priority: 0.8, changefreq: "monthly" as const },
    })),
    {
      path: agencyCaseStudiesHead.path,
      head: agencyCaseStudiesHead,
      body: html(<HelmetProvider><StaticRouter location={agencyCaseStudiesHead.path}><AgencyCaseStudies /></StaticRouter></HelmetProvider>),
      card: { eyebrow: "Case studies", title: "Campaigns, in full", meta: "Revenue, return on ad spend and lead quality" },
      sitemap: { priority: 0.8, changefreq: "monthly" },
    },
    {
      path: "/agency/blog",
      head: blogIndexHead(),
      body: html(
        <HelmetProvider>
          <StaticRouter location="/agency/blog"><AgencyBlog /></StaticRouter>
        </HelmetProvider>,
      ),
      card: {
        eyebrow: "The Blog",
        title: "Digital marketing for Kenyan brands, written plainly.",
        meta: `${blogPosts.length} articles on Meta Ads, Google Ads, SEO and TikTok`,
      },
      sitemap: { priority: 0.8, changefreq: "weekly", lastmod: newest(blogPosts) },
    },
  ];

  for (const hub of blogHubs) {
    const head = blogHubHead(hub);
    const posts = getHubPosts(hub);
    routes.push({
      path: head.path,
      head,
      body: renderPrimary(
        head.path,
        <Routes>
          <Route path="/agency/blog/topics/:hub" element={<AgencyBlogHub />} />
        </Routes>,
      ),
      card: { eyebrow: "Topic guide", title: hub.name, meta: hub.tagline },
      sitemap: { priority: 0.8, changefreq: "weekly", lastmod: newest(posts) },
    });
  }

  for (const post of blogPosts) {
    const head = blogPostHead(post);
    routes.push({
      path: head.path,
      head,
      body: html(<PostPage post={post} />),
      card: {
        eyebrow: getPrimaryHubForPost(post.slug)?.name ?? post.category,
        title: post.title,
        meta: `${post.readTime} · ${post.dateLabel}`,
      },
      sitemap: { priority: 0.7, changefreq: "monthly", lastmod: post.date },
    });
  }

  for (const page of servicePages) {
    const head = serviceHead(page, getServiceVisuals(page.slug)?.hero);
    routes.push({
      path: head.path,
      head,
      body: html(<HelmetProvider><StaticRouter location={head.path}><AgencyServiceContent page={page} /></StaticRouter></HelmetProvider>),
      card: { eyebrow: page.navLabel, title: page.name, meta: page.price.amount },
      // Drafts stay noindex and out of the sitemap until their [CONFIRM] markers are cleared.
      sitemap: page.draft ? undefined : { priority: 0.9, changefreq: "monthly", lastmod: page.updated },
    });
  }

  const caseStudyPosts = blogHubs.find((h) => h.slug === "case-studies");
  routes.push(
    {
      path: STATIC_HEADS.workCaseStudies.path,
      head: STATIC_HEADS.workCaseStudies,
      body: html(
        <SimplePage head={STATIC_HEADS.workCaseStudies}>
          {caseStudies.map((study) => (
            <section key={study.id} id={study.id}>
              <h2>{study.title}</h2>
              <p>{study.tag} · {study.period}</p>
              <p>{study.summary}</p>
              <ul>
                {study.stats.map(({ label, value }) => <li key={label}>{value} {label.toLowerCase()}</li>)}
              </ul>
            </section>
          ))}
          {caseStudyPosts && (
            <ul>
              {getHubPosts(caseStudyPosts).map((p) => (
                <PostLink key={p.slug} post={p} />
              ))}
            </ul>
          )}
        </SimplePage>,
      ),
    },
    {
      path: STATIC_HEADS.workVideos.path,
      head: STATIC_HEADS.workVideos,
      body: html(<SimplePage head={STATIC_HEADS.workVideos}>
        <h2>Brand films and interviews</h2>
        <ul>{longVideos.map((video) => <li key={video.link}><a href={video.link}>{video.title}</a><p>{video.description}</p></li>)}</ul>
        <h2>Short-form videos</h2>
        <ul>{shortVideos.map((video) => <li key={video.link}><a href={video.link}>{video.title}</a><p>{video.description}</p></li>)}</ul>
      </SimplePage>),
      sitemap: { priority: 0.8, changefreq: "monthly" },
    },
    {
      path: STATIC_HEADS.workDesign.path,
      head: STATIC_HEADS.workDesign,
      body: html(<SimplePage head={STATIC_HEADS.workDesign}>
        <h2>Campaign and brand artwork</h2>
        {designs.map((design) => <section key={design.title}><h3>{design.title}</h3><p>{design.description}</p><img src={design.image} alt={design.title} width={400} loading="lazy" /></section>)}
      </SimplePage>),
      sitemap: { priority: 0.8, changefreq: "monthly" },
    },
    {
      path: STATIC_HEADS.workMockups.path,
      head: STATIC_HEADS.workMockups,
      body: html(<SimplePage head={STATIC_HEADS.workMockups}>
        <h2>Design, out in the world.</h2>
        <p>Concept applications of portfolio brand identities on paper, fabric and everyday objects.</p>
        {mockups.map((item) => <section key={item.id}>
          <h3>{item.brand}: {item.title}</h3>
          <p>{item.description} Concept visualisation.</p>
          <img src={item.thumb} alt={item.alt} width={768} height={512} loading="lazy" />
          {item.kitHref && <p><a href={item.kitHref}>View {item.brand} brand kit</a></p>}
        </section>)}
      </SimplePage>),
      sitemap: { priority: 0.8, changefreq: "monthly" },
    },
    {
      path: STATIC_HEADS.workBranding.path,
      head: brandingIndexHead(brands),
      body: html(
        <SimplePage head={STATIC_HEADS.workBranding}>
          <ul>
            {brands.map((b) => (
              <li key={b.slug}>
                <a href={`/work/branding/${b.slug}`}>
                  {b.name} {b.seo.workType.toLowerCase()}
                </a>{" "}
                — {b.tagline}
              </li>
            ))}
          </ul>
        </SimplePage>,
      ),
      sitemap: { priority: 0.8, changefreq: "monthly" },
    },
  );

  for (const brand of brands) {
    const head = brandHead(brand);
    routes.push({
      path: head.path,
      head,
      body: html(<BrandPageBody brand={brand} />),
      card: { eyebrow: brand.seo.workType, title: brand.name, meta: brand.tagline },
      sitemap: { priority: 0.7, changefreq: "yearly" },
    });
  }

  const checkup = freeAdsCheckupHead();
  routes.push({
    path: checkup.path,
    head: checkup,
    body: html(<HelmetProvider><StaticRouter location={checkup.path}><FreeAdsCheckup /></StaticRouter></HelmetProvider>),
    card: { eyebrow: "Free offer", title: freeAdsCheckup.headline, meta: "Your check-up on WhatsApp within 24 hours" },
    sitemap: { priority: 0.9, changefreq: "monthly", lastmod: freeAdsCheckup.updated },
  });

  const calculator = calculatorHead();
  routes.push({
    path: calculator.path,
    head: calculator,
    body: html(
      <Shell>
        <p>
          <a href="/">Agency</a> › Ad Budget Calculator
        </p>
        <h1>{CALCULATOR_TITLE}</h1>
        <p>{CALCULATOR_INTRO}</p>
        <p>
          Start with your monthly ad budget and typical sale amount. Add what it costs to deliver a sale to find
          the sales you need to cover both costs. If you already know your cost per lead, use the detailed forecast
          to estimate enquiries, sales and monthly profit or loss.
        </p>
        <h2>How the calculator works</h2>
        {CALCULATOR_METHOD.map((p) => (
          <p key={p}>{p}</p>
        ))}
        <h2>Questions</h2>
        {CALCULATOR_FAQS.map((f) => (
          <div key={f.q}>
            <h3>{f.q}</h3>
            <p>{f.a}</p>
          </div>
        ))}
        <h2>Go deeper on the numbers</h2>
        <ul>
          {CALCULATOR_READING.map((slug) => blogPosts.find((p) => p.slug === slug))
            .filter((p): p is BlogPost => Boolean(p))
            .map((p) => (
              <PostLink key={p.slug} post={p} />
            ))}
        </ul>
      </Shell>,
    ),
    card: {
      eyebrow: "Free tool",
      title: CALCULATOR_TITLE,
      meta: "See the cost per lead you can afford before you spend",
    },
    sitemap: { priority: 0.8, changefreq: "monthly" },
  });

  for (const head of [STATIC_HEADS.connect, STATIC_HEADS.privacy, STATIC_HEADS.cookies, STATIC_HEADS.terms]) {
    routes.push({
      path: head.path,
      head,
      body: html(<SimplePage head={head} />),
      sitemap: head === STATIC_HEADS.connect ? undefined : { priority: 0.3, changefreq: "yearly" },
    });
  }

  return routes;
}
