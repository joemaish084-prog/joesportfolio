// Run after npm run build. Check the HTML that crawlers actually receive.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { getPrerenderRoutes, SITE_URL } from "../node_modules/.cache/prerender/routes.mjs";

const routes = getPrerenderRoutes();
const routePaths = new Set(routes.map((route) => route.path));
const titles = new Set();
let links = 0;
let images = 0;
let articles = 0;
const decode = (text) => text.replace(/&quot;/g, '"').replace(/&#x27;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
const fileFor = (route) => path.join("dist", route === "/" ? "index.html" : `${route.slice(1)}.html`);
const tags = (html, name) => [...html.matchAll(new RegExp(`<${name}\\b([^>]*)>`, "g"))].map((match) =>
  Object.fromEntries([...match[1].matchAll(/([\w:-]+)="([^"]*)"/g)].map(([, key, value]) => [key, decode(value)])),
);
const schemaNodes = (node, check) => {
  if (!node || typeof node !== "object") return;
  check(node);
  Object.values(node).forEach((child) => schemaNodes(child, check));
};
const localFile = (url) => path.join("dist", decodeURIComponent(url.pathname.slice(1)));
const profileUrl = `${SITE_URL}/portfolio`;
const profileId = `${profileUrl}#person`;
const canonicalHost = new URL(SITE_URL).hostname;
const apexHost = canonicalHost.replace(/^www\./, "");
const legacyPaths = new Set(["/agency", "/work/case-studies"]);
const caseStudyPath = "/agency/case-studies";
const caseStudyIds = new Set(tags(fs.readFileSync(fileFor(caseStudyPath), "utf8"), "section").map(({ id }) => id));

for (const route of routes) {
  const html = fs.readFileSync(fileFor(route.path), "utf8");
  const label = route.path;
  const metas = tags(html, "meta");
  const meta = (name) => metas.filter((tag) => tag.name === name || tag.property === name);
  const canonical = `${SITE_URL}${route.head.canonicalPath ?? route.path}`;
  const title = [...html.matchAll(/<title[^>]*>(.*?)<\/title>/gs)];
  assert.equal(title.length, 1, `${label}: exactly one title`);
  assert.equal(decode(title[0][1]), route.head.title, `${label}: generated title matches source`);
  assert(!titles.has(route.head.title), `${label}: duplicate title`);
  titles.add(route.head.title);
  assert.equal(meta("description").length, 1, `${label}: exactly one description`);
  assert.equal(meta("description")[0].content, route.head.description, `${label}: description matches source`);
  assert.deepEqual(tags(html, "link").filter((tag) => tag.rel === "canonical").map((tag) => tag.href), [canonical], `${label}: self canonical`);
  assert.equal(meta("robots").length, 1, `${label}: exactly one robots directive`);
  assert.equal(meta("robots")[0].content.includes("noindex"), Boolean(route.head.noindex), `${label}: indexing matches draft status`);
  assert.equal((html.match(/<h1\b/g) ?? []).length, 1, `${label}: exactly one H1`);
  assert.match(html, /<div id="root">[\s\S]+?<\/div>/, `${label}: readable initial HTML`);
  if (route.sitemap) assert.equal(canonical, `${SITE_URL}${route.path}`, `${label}: sitemap entry is self-canonical`);
  assert.equal(meta("og:url")[0]?.content, canonical, `${label}: Open Graph URL`);
  for (const name of ["og:image", "twitter:image"]) {
    assert.equal(meta(name).length, 1, `${label}: ${name}`);
    const url = new URL(meta(name)[0].content);
    assert.equal(url.protocol, "https:", `${label}: HTTPS social image`);
    if (url.origin === SITE_URL) assert(fs.existsSync(localFile(url)), `${label}: missing social image ${url.pathname}`);
  }
  if (route.head.imageAlt) {
    for (const name of ["og:image:alt", "twitter:image:alt"]) {
      assert.deepEqual(meta(name).map((tag) => tag.content), [route.head.imageAlt], `${label}: ${name}`);
    }
  }
  for (const image of tags(html, "img")) {
    images++;
    assert(Object.hasOwn(image, "alt"), `${label}: image needs alt (empty for decorative images)`);
    const url = new URL(image.src, canonical);
    if (url.origin === SITE_URL) assert(fs.existsSync(localFile(url)), `${label}: missing image ${url.pathname}`);
    const candidates = (image.srcSet ?? image.srcset ?? "").split(",");
    for (const candidate of candidates) {
      const src = candidate.trim().split(/\s+/)[0];
      if (!src.startsWith("/")) continue;
      assert(fs.existsSync(localFile(new URL(src, canonical))), `${label}: missing responsive image ${src}`);
    }
  }
  for (const link of tags(html, "a")) {
    if (!link.href) continue;
    const url = new URL(link.href, canonical);
    if (url.hostname === apexHost || url.hostname === canonicalHost) {
      assert.equal(url.origin, SITE_URL, `${label}: use the preferred HTTPS hostname for ${link.href}`);
    }
    if (url.origin !== SITE_URL) continue;
    links++;
    assert(!legacyPaths.has(url.pathname.replace(/\/+$/, "")), `${label}: link to the preferred page instead of ${link.href}`);
    if (url.pathname === caseStudyPath && url.hash) {
      assert(caseStudyIds.has(decodeURIComponent(url.hash.slice(1))), `${label}: case study section exists for ${link.href}`);
    }
    // Hash destinations inside interactive sections are checked in the browser.
    assert(routePaths.has(url.pathname) || fs.existsSync(localFile(url)), `${label}: broken internal link ${link.href}`);
  }
  const schemas = [...html.matchAll(/<script\b[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)].map((match) => JSON.parse(match[1]));
  assert.deepEqual(schemas, JSON.parse(JSON.stringify(route.head.jsonLd ?? [])), `${label}: only this page's structured data is emitted`);
  schemas.forEach((schema) => schemaNodes(schema, (node) => {
    for (const key of ["price", "minPrice", "maxPrice"]) {
      if (key in node) assert(Number.isFinite(Number(node[key])), `${label}: ${key} must be numeric`);
    }
    assert(node["@type"] !== "AggregateRating", `${label}: unsupported testimonial rating markup`);
  }));
  if (route.path.startsWith("/agency/blog/") || route.path.startsWith("/agency/lead") || route.path === "/agency/ad-budget-calculator") {
    assert(schemas.some((schema) => schema["@type"] === "BreadcrumbList"), `${label}: standalone breadcrumbs`);
  }
  if (label === "/portfolio") {
    const profile = schemas.find((schema) => schema["@type"] === "ProfilePage");
    assert.equal(profile?.url, profileUrl, `${label}: author profile URL`);
    assert.equal(profile?.mainEntity?.["@id"], profileId, `${label}: author identity`);
  }
  if (/^\/agency\/blog\/[^/]+$/.test(label)) {
    articles++;
    const article = html.match(/<article\b[^>]*>[\s\S]*?<\/article>/)?.[0];
    assert(article && !html.includes('data-prerender=""'), `${label}: actual article in the initial HTML`);
    const post = schemas.find((schema) => schema["@type"] === "BlogPosting");
    assert(post, `${label}: BlogPosting structured data`);
    assert.equal(post.mainEntityOfPage["@id"], canonical, `${label}: article schema canonical`);
    assert.equal(decode(article.match(/<h1\b[^>]*>(.*?)<\/h1>/s)?.[1] ?? ""), post.headline, `${label}: visible article headline matches schema`);
    assert.equal(tags(article, "time")[0]?.dateTime, post.datePublished, `${label}: visible publication date matches schema`);
    assert.equal(post.datePublished, route.sitemap?.lastmod, `${label}: sitemap date matches publication date`);
    assert.equal(post.author["@id"], profileId, `${label}: article author identity`);
    assert.equal(post.author.url, profileUrl, `${label}: article author profile`);
    assert(tags(article, "a").some((tag) => tag.rel === "author" && tag.href === "/portfolio"), `${label}: visible author link`);
    assert.equal(post.publisher["@id"], `${SITE_URL}/agency#organization`, `${label}: agency publisher identity`);
    const cover = tags(article, "img")[0];
    assert(cover, `${label}: visible cover image`);
    const shownImage = new URL(cover.src, canonical);
    const schemaImage = new URL(post.image);
    if (shownImage.hostname === "images.unsplash.com" && schemaImage.hostname === shownImage.hostname) {
      // The small default source and schema image can be different sizes of the same photo.
      shownImage.searchParams.delete("w");
      schemaImage.searchParams.delete("w");
    }
    assert.equal(shownImage.href, schemaImage.href, `${label}: article image matches schema`);
    assert(tags(html, "a").some((tag) => tag.href === "/agency/case-studies"), `${label}: crawlable link to agency case studies`);
    const toc = html.match(/<nav aria-label="Table of contents"[^>]*>([\s\S]*?)<\/nav>/)?.[1] ?? "";
    assert.deepEqual(tags(toc, "a").filter((tag) => tag.href.startsWith("#")).map((tag) => tag.href.slice(1)), tags(article, "section").map((tag) => tag.id).filter(Boolean), `${label}: table of contents reaches the article sections`);
  }
}

const sitemap = fs.readFileSync("dist/sitemap.xml", "utf8");
const locations = [...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map((match) => decode(match[1])).sort();
const expected = routes.filter((route) => route.sitemap && !route.head.noindex).map((route) => `${SITE_URL}${route.path}`).sort();
assert.deepEqual(locations, expected, "Sitemap must list exactly the canonical, indexable routes");
assert(fs.readFileSync("dist/robots.txt", "utf8").includes(`Sitemap: ${SITE_URL}/sitemap.xml`), "Robots sitemap declaration");
assert(fs.existsSync("dist/llms.txt"), "Optional llms.txt is preserved");
for (const file of ["spa-shell.html", "404.html"]) {
  assert(tags(fs.readFileSync(`dist/${file}`, "utf8"), "meta").some((tag) => tag.name === "robots" && tag.content.includes("noindex")), `${file}: must remain noindex`);
}
const config = JSON.parse(fs.readFileSync("vercel.json", "utf8"));
assert(config.rewrites.every((rule) => ["/hub/:path*", "/portal/:path*", "/admin"].includes(rule.source)), "Unknown URLs must reach the real 404, not an SPA catch-all");
const apexRedirects = config.redirects.filter((rule) => rule.has?.some((condition) => condition.type === "host" && condition.value === apexHost));
for (const source of ["/", "/:path*"]) {
  const rule = apexRedirects.find((redirect) => redirect.source === source);
  assert.equal(rule?.destination, `${SITE_URL}${source}`, `${source}: apex redirect preserves the path on the preferred host`);
  assert.equal(rule?.statusCode, 301, `${source}: apex redirect must return 301`);
}
console.log(`SEO checks passed: ${routes.length} pages including ${articles} articles, ${locations.length} sitemap entries, ${links} internal links, ${images} image tags.`);
