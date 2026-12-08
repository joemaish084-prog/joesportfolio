import { AgencySectionLinks } from "@/components/agency/AgencyNavigation";
import { contentImageProps } from "@/lib/responsiveImage";
import { useEffect } from "react";
import { Link, Navigate, useParams } from "react-router-dom";
import { Seo } from "@/components/Seo";
import { blogHubHead } from "@/seo/pageHeads";
import { ArrowDown, ArrowLeft, ArrowRight, ChevronDown, ChevronRight, Clock, Eye } from "lucide-react";
import { blogHubs, getHubBySlug, getHubPosts, hubServiceLinkLabel, resolveHubServiceHref } from "@/data/blogHubs";
import type { BlogSummary } from "@/data/blogSummaries";
import { Footer } from "@/components/Footer";
import { SiteHeader } from "@/components/SiteHeader";
import { useBlogViews, formatViews, SHOW_BLOG_VIEWS } from "@/lib/useBlogViews";
import NotFound from "./NotFound";

const cardInteraction = "group overflow-hidden rounded-2xl border border-border bg-card transition-colors hover:border-foreground/30 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring motion-safe:transition-[border-color,transform] motion-safe:hover:-translate-y-0.5 motion-safe:active:translate-y-0";
const coverInteraction = "absolute inset-0 h-full w-full object-cover motion-safe:transition-transform motion-safe:duration-500 motion-safe:group-hover:scale-[1.03]";

function ArticleMeta({ post, views }: { post: BlogSummary; views?: number }) {
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground sm:text-sm">
      <time dateTime={post.date}>{post.dateLabel}</time>
      <span className="inline-flex items-center gap-1.5">
        <Clock className="h-3.5 w-3.5" aria-hidden="true" /> {post.readTime}
      </span>
      {SHOW_BLOG_VIEWS && views !== undefined && (
        <span className="inline-flex items-center gap-1.5">
          <Eye className="h-3.5 w-3.5" aria-hidden="true" /> {formatViews(views)} views
        </span>
      )}
    </div>
  );
}

const AgencyBlogHub = () => {
  const { hub: hubSlug } = useParams();
  const hub = getHubBySlug(hubSlug);
  const views = useBlogViews();

  useEffect(() => {
    if (window.location.hash === "#hub-articles") {
      document.getElementById("hub-articles")?.scrollIntoView();
    } else {
      window.scrollTo(0, 0);
    }
  }, [hubSlug]);

  if (!hub) return <NotFound />;
  // Old topic addresses (for example /topics/google-ads) move to the current one.
  if (hub.slug !== hubSlug) return <Navigate to={`/agency/blog/topics/${hub.slug}`} replace />;

  const posts = getHubPosts(hub);
  const [lead, ...others] = posts;
  const otherHubs = blogHubs.filter((h) => h.slug !== hub.slug);

  return (
    <>
      <Seo {...blogHubHead(hub)} />

      <SiteHeader />
      <div className="min-h-screen bg-background text-foreground">
        <main className="mx-auto max-w-6xl px-5 pb-24 pt-20 sm:px-8 sm:pt-28">
          <AgencySectionLinks className="mb-2 text-muted-foreground max-sm:gap-y-0" />
          <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            <Link to="/agency/blog" className="inline-flex min-h-11 items-center gap-2 underline-offset-4 hover:text-foreground hover:underline">
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              All topics
            </Link>
            <ChevronRight className="h-3.5 w-3.5 text-muted-foreground/50" aria-hidden="true" />
            <span className="font-medium text-foreground">{hub.name}</span>
          </nav>

          <header className="mt-5 grid gap-3 sm:mt-8 lg:grid-cols-2 lg:items-center lg:gap-10 motion-safe:animate-fade-in">
            <h1 className="text-balance font-serif text-5xl leading-[0.98] tracking-tight sm:text-6xl lg:text-7xl">{hub.name}</h1>
            <div className="max-w-prose text-base leading-relaxed text-muted-foreground sm:text-lg">
              <p>{hub.tagline}</p>
              {others.length > 0 && (
                <a href="#hub-articles" className="group mt-1 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-foreground underline-offset-4 hover:underline">
                  Browse {others.length} more {others.length === 1 ? "article" : "articles"}
                  <ArrowDown className="h-4 w-4 motion-safe:transition-transform motion-safe:group-hover:translate-y-0.5" aria-hidden="true" />
                </a>
              )}
            </div>
          </header>

          {lead && (
            <section aria-labelledby="featured-article" className="mt-8 sm:mt-10">
              <h2 id="featured-article" className="mb-3 flex items-center gap-2.5 text-xs font-semibold uppercase tracking-widest text-muted-foreground">
                <span className="h-2 w-2 rounded-full bg-primary" aria-hidden="true" />
                Featured article
              </h2>
              <Link to={`/agency/blog/${lead.slug}`} aria-labelledby="featured-title" className={`${cardInteraction} grid lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]`}>
                <div className="relative aspect-[16/9] overflow-hidden bg-muted lg:order-last lg:aspect-auto">
                  <img
                    src={lead.thumbnail}
                    {...contentImageProps(lead.thumbnail, "(min-width: 1152px) 592px, (min-width: 1024px) 52vw, (min-width: 640px) calc(100vw - 64px), calc(100vw - 40px)")}
                    alt={lead.thumbnailAlt}
                    loading="eager"
                    {...{ fetchpriority: "high" }}
                    className={coverInteraction}
                  />
                </div>
                <div className="flex flex-col items-start justify-center p-6 sm:p-8 lg:min-h-[21rem] lg:p-9">
                  <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-muted-foreground">{lead.category}</p>
                  <h3 id="featured-title" className="text-pretty font-display text-2xl font-bold leading-tight tracking-tight sm:text-4xl">
                    {lead.title}
                  </h3>
                  <p className="mt-3 max-w-prose text-base leading-relaxed text-muted-foreground">{lead.excerpt}</p>
                  <div className="mt-5"><ArticleMeta post={lead} views={views[lead.slug]} /></div>
                  <span className="mt-6 inline-flex min-h-11 items-center gap-2 rounded-full bg-primary px-5 py-2 text-sm font-semibold text-primary-foreground transition-colors group-hover:bg-primary/85">
                    Read article
                    <ArrowRight className="h-4 w-4 motion-safe:transition-transform motion-safe:group-hover:translate-x-0.5" aria-hidden="true" />
                  </span>
                </div>
              </Link>
            </section>
          )}

          <details className="group mt-3 max-w-prose text-sm leading-relaxed text-muted-foreground sm:text-base">
            <summary className="flex min-h-11 w-fit cursor-pointer list-none items-center gap-2 text-sm font-semibold text-foreground underline-offset-4 hover:underline [&::-webkit-details-marker]:hidden">
              About this topic
              <ChevronDown className="h-4 w-4 group-open:rotate-180" aria-hidden="true" />
            </summary>
            <div className="space-y-3 pb-2 pt-1">
              {hub.intro.map((p, i) => <p key={i}>{p}</p>)}
            </div>
          </details>

          {others.length > 0 && (
            <section aria-labelledby="hub-articles" className="mt-8 border-t border-border pt-7 sm:mt-12 sm:pt-9">
              <h2 id="hub-articles" tabIndex={-1} className="scroll-mt-28 font-display text-2xl font-bold tracking-tight sm:text-3xl">
                More articles
              </h2>
              <ol className="mt-5 grid gap-5 sm:mt-6 sm:grid-cols-2 lg:grid-cols-3" role="list">
                {others.map((post) => (
                  <li key={post.slug}>
                    <Link
                      to={`/agency/blog/${post.slug}`}
                      aria-labelledby={`title-${post.slug}`}
                      className={`${cardInteraction} flex h-full flex-col`}
                    >
                      <div className="relative aspect-[16/9] overflow-hidden bg-muted">
                        <img
                          src={post.thumbnail}
                          {...contentImageProps(post.thumbnail, "(min-width: 1152px) 350px, (min-width: 1024px) 31vw, (min-width: 640px) 45vw, calc(100vw - 40px)")}
                          alt={post.thumbnailAlt}
                          loading="lazy"
                          decoding="async"
                          className={coverInteraction}
                        />
                      </div>
                      <div className="flex flex-1 flex-col p-6">
                        <p className="mb-2 text-xs font-semibold uppercase tracking-widest text-muted-foreground">{post.category}</p>
                        <h3 id={`title-${post.slug}`} className="text-pretty font-display text-xl font-bold leading-snug tracking-tight underline-offset-4 group-hover:underline">
                          {post.title}
                        </h3>
                        <p className="mb-5 mt-2 text-sm leading-relaxed text-muted-foreground">{post.excerpt}</p>
                        <div className="mt-auto flex items-center justify-between gap-3 border-t border-border pt-3">
                          <ArticleMeta post={post} views={views[post.slug]} />
                          <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-border text-foreground transition-colors group-hover:border-primary group-hover:bg-primary group-hover:text-primary-foreground">
                            <ArrowRight className="h-4 w-4 motion-safe:transition-transform motion-safe:group-hover:translate-x-0.5" aria-hidden="true" />
                          </span>
                        </div>
                      </div>
                    </Link>
                  </li>
                ))}
              </ol>
            </section>
          )}

          {/* Related service */}
          <section className="mt-16 rounded-2xl border border-border p-8 sm:p-10">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">
              Related service
            </p>
            <div className="mt-4 sm:flex sm:items-end sm:justify-between sm:gap-8">
              <div className="max-w-xl">
                <h2 className="text-2xl font-bold tracking-tight">{hub.service.name}</h2>
                <p className="mt-1 text-sm font-semibold text-primary">{hub.service.price}</p>
                <p className="mt-3 text-base leading-relaxed text-muted-foreground">{hub.service.blurb}</p>
              </div>
              <Link
                to={resolveHubServiceHref(hub)}
                className="mt-6 inline-flex flex-shrink-0 items-center gap-2 rounded-full border border-foreground px-6 py-3 text-sm font-semibold text-foreground transition-colors hover:bg-foreground hover:text-background sm:mt-0"
              >
                {hubServiceLinkLabel(hub)}
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </section>

          {/* Hub CTA */}
          <section className="mt-8 rounded-2xl border border-border bg-card p-8 text-center sm:p-12">
            <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">{hub.cta.heading}</h2>
            <p className="mx-auto mt-3 max-w-xl text-base leading-relaxed text-muted-foreground">{hub.cta.body}</p>
            {hub.cta.external ? (
              <a
                href={hub.cta.href}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-7 inline-flex items-center gap-2 rounded-full bg-primary px-7 py-3.5 text-sm font-semibold text-white transition-opacity hover:opacity-90"
              >
                {hub.cta.label}
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </a>
            ) : (
              <Link
                to={hub.cta.href}
                className="mt-7 inline-flex items-center gap-2 rounded-full bg-primary px-7 py-3.5 text-sm font-semibold text-white transition-opacity hover:opacity-90"
              >
                {hub.cta.label}
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            )}
          </section>

          {/* Other hubs */}
          <section className="mt-20 border-t border-border pt-14">
            <h2 className="text-2xl font-bold tracking-tight">Other topics</h2>
            <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {otherHubs.map((h) => (
                <Link
                  key={h.slug}
                  to={`/agency/blog/topics/${h.slug}`}
                  className="group rounded-2xl border border-border p-6 transition-shadow hover:shadow-[0_8px_30px_rgba(0,0,0,0.06)]"
                >
                  <h.icon className="h-5 w-5 text-primary" aria-hidden="true" />
                  <h3 className="mt-4 text-base font-bold tracking-tight group-hover:text-primary">
                    {h.name}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{h.tagline}</p>
                </Link>
              ))}
            </div>
          </section>
        </main>
        <Footer />
      </div>
    </>
  );
};

export default AgencyBlogHub;
