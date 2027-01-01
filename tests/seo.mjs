import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import parser from "next/dist/compiled/node-html-parser/index.js";

const read = (file) => JSON.parse(readFileSync(file, "utf8"));
const routes = read("content/routes.json"),
  site = read("content/site.json");
const production =
  process.env.POITOU_INDEXATION === "production" &&
  routes[0].status === "published";
const port = process.env.SEO_PORT ?? "3187";
assert.match(port, /^\d+$/);
const get = (path) =>
  fetch("http://127.0.0.1:" + port + path, { redirect: "manual" });
const live = routes.filter((r) => r.status === "published");
const clean = (value) => value.replace(/\s+/gu, " ").trim();
const one = (doc, selector) => {
  const found = doc.querySelectorAll(selector);
  assert.equal(found.length, 1, selector);
  return found[0];
};
const xml = await get("/sitemap.xml");
assert.equal(xml.status, 200);
assert.match(xml.headers.get("content-type"), /xml/);
const body = await xml.text();
assert.doesNotMatch(body, /<(?:priority|changefreq)>/);
const locs = [...body.matchAll(/<loc>(.*?)<\/loc>/g)].map((x) => x[1]).sort();
const targets = production ? live.filter((r) => r.indexable) : [];
assert.deepEqual(locs, targets.map((r) => site.origin + r.path).sort());
for (const url of targets) {
  assert.ok(body.includes("<lastmod>" + url.modified + "</lastmod>"), url.path);
}
const robots = await get("/robots.txt");
assert.equal(robots.status, 200);
const rules = await robots.text();
if (production) {
  assert.ok(rules.includes("Sitemap: " + site.origin + "/sitemap.xml"));
  assert.match(rules, /^Allow: \/$/m);
  assert.doesNotMatch(rules, /^Disallow: \/$/m);
} else {
  assert.match(rules, /^Disallow: \/$/m);
  assert.ok(!rules.includes("Sitemap:"));
}
const seen = new Set(["/"]),
  anchors = [],
  pages = new Map(),
  assets = new Set();
for (const path of seen) {
  const route = routes.find((r) => r.path === path);
  assert.ok(route, path);
  for (const suffix of ["", "?utm_source=campagne&utm_medium=test"]) {
    const res = await get(path + suffix);
    assert.equal(res.status, 200, path);
    const html = await res.text();
    assert.doesNotMatch(html, /\billustrations?\b|\bIA\b|intelligence artificielle/iu, path);
    const doc = parser.parse(html);
    const canonical = site.origin + path;
    const noindex = !locs.includes(canonical);
    const tag = one(doc, "meta[name=robots]").getAttribute("content");
    assert.equal(tag.includes("noindex"), noindex, path + " robots");
    if (!production)
      assert.match(res.headers.get("x-robots-tag") ?? "", /noindex/i);
    if (!noindex)
      assert.doesNotMatch(res.headers.get("x-robots-tag") ?? "", /noindex/i);
    assert.equal(clean(one(doc, "h1").text), route.h1, path);
    assert.equal(clean(one(doc, "title").text), route.title, path);
    assert.equal(doc.querySelectorAll("[hreflang]").length, 0);
    for (const [selector, attr, value] of [
      ["link[rel=canonical]", "href", canonical],
      ["meta[property='og:url']", "content", canonical],
      ["meta[property='og:title']", "content", route.title],
      ["meta[name='description']", "content", route.description],
      ["meta[property='og:description']", "content", route.description],
      [
        "meta[property='og:image']",
        "content",
        site.origin + "/clim/partage.webp",
      ],
    ])
      assert.equal(
        one(doc, selector).getAttribute(attr),
        value,
        path + " " + selector,
      );
    const graph = JSON.parse(
      one(doc, "script[type='application/ld+json']").rawText,
    )["@graph"];
    const has = (type) => graph.find((node) => node["@type"] === type);
    assert.ok(has("Organization") && has("WebSite"));
    assert.equal(has("WebPage").url, canonical);
    if (path === "/") {
      assert.ok(has("Service"));
      const assurances = clean(one(doc, "#garanties").text);
      assert.doesNotMatch(assurances, /partage de vos coordonnées|documents à vérifier|Repères du ministère/i);
      assert.match(assurances, /un réseau d’installateurs partenaires dans la Vienne/);
      assert.match(assurances, /Nous recherchons le meilleur prix pour votre installation/);
      assert.doesNotMatch(assurances, /prix garanti|prix imbattable|[0-9]\s*€/i);
      if (!production || read("content/evidence.json").installationVerified) {
        assert.match(assurances, /Des installateurs assurés et habilités/);
        assert.match(assurances, /Une réponse rapide/);
      } else {
        assert.doesNotMatch(assurances, /assurés et habilités|réponse rapide|partenaires sont formés/);
      }
      assert.ok(
        doc.querySelectorAll("#faq details summary").length >= 13,
        "FAQ",
      );
    } else {
      assert.equal(
        has("BreadcrumbList").itemListElement.at(-1).item,
        canonical,
      );
      assert.ok(one(doc, "#fil").text.includes(route.h1));
      assert.ok(doc.querySelectorAll("article details summary").length >= 2);
      assert.ok(doc.querySelector("article table"));
    }
    if (suffix) continue;
    pages.set(path, doc);
    const internal = new Set();
    for (const link of doc.querySelectorAll("a[href]")) {
      const raw = link.getAttribute("href");
      assert.ok(raw && raw !== "#", path);
      const url = new URL(raw, canonical);
      if (["mailto:", "tel:"].includes(url.protocol)) continue;
      assert.equal(url.protocol, "https:", raw);
      assert.ok(!site.aliases.includes(url.hostname), raw);
      if (url.origin !== site.origin) continue;
      assert.ok(!url.search && url.pathname.endsWith("/"), raw);
      seen.add(url.pathname);
      internal.add(url.pathname + url.hash);
      if (url.hash) anchors.push([url.pathname, url.hash]);
    }
    assert.ok(internal.has("/#devis"), "Lien devis absent " + path);
    if (production) {
      const linksInMain = doc
        .querySelectorAll("main a[href]")
        .map((a) => a.getAttribute("href"));
      for (const link of route.related.filter((p) =>
        live.some((r) => r.path === p),
      )) {
        assert.ok(
          linksInMain.includes(site.origin + link),
          "Lien éditorial manquant " + path + " vers " + link,
        );
      }
    }
    for (const el of doc.querySelectorAll("[srcset]")) {
      for (const option of el.getAttribute("srcset").split(",")) {
        const [src] = option.trim().split(/\s+/);
        if (src.startsWith("/")) assets.add(src);
      }
    }
    for (const img of doc.querySelectorAll("img[src]")) {
      const src = img.getAttribute("src");
      if (src.startsWith("/")) assets.add(src);
    }
  }
}
assert.deepEqual(
  [...seen].sort(),
  [...new Set(["/", ...live.map((r) => r.path)])].sort(),
);
for (const [path, id] of anchors)
  assert.ok(pages.get(path)?.querySelector(id), "Ancre manquante " + path + id);
assets.add("/clim/partage.webp");
for (const asset of assets) assert.equal((await get(asset)).status, 200, asset);
for (const path of [
  "/inconnu/",
  "/preview/",
  "/devis/",
  "/confirmation/",
  ...routes
    .slice(1)
    .filter((r) => r.status === "draft")
    .map((r) => r.path),
])
  assert.equal((await get(path)).status, 404, path);
console.log(
  "SEO OK • " +
    pages.size +
    " pages parcourues, " +
    locs.length +
    " URL dans le sitemap. HTML serveur, UTM, titres, FAQ, OG, JSON-LD, liens, images, robots et 404.",
);
