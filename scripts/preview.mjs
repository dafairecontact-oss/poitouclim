// Export statique de la démonstration après npm run build.
// Liste blanche stricte. Ni serveur, ni données métier, ni sources de travail.
import { readFileSync, writeFileSync, copyFileSync, mkdirSync, readdirSync, existsSync, renameSync, mkdtempSync } from "node:fs";
import { join, dirname } from "node:path";
import assert from "node:assert/strict";

const page = readFileSync(".next/server/app/index.html", "utf8");
assert.match(page, /name="robots" content="noindex, nofollow"/);
assert.ok(page.includes('\\"live\\":false'));
assert.ok(!page.includes('\\"live\\":true'));
assert.ok(!page.includes("sb_secret_"));
assert.ok(JSON.parse(readFileSync("content/routes.json"))[0].status !== "published");

const cloudflare = process.argv.includes("--cloudflare");
const dest = cloudflare ? "dist" : "previsualisation/dist";
mkdirSync("audit", { recursive: true });
mkdirSync(dirname(dest), { recursive: true });
const build = mkdtempSync("audit/export-");
const send = (file, path) => {
  const dst = join(build, path);
  mkdirSync(dirname(dst), { recursive: true });
  copyFileSync(file, dst);
};
for (const path of readdirSync(".next/static", { recursive: true })) {
  if (!/^(media|css|chunks)\/[\w./-]+\.(woff2|css|js)$/.test(path)) continue;
  if (/^chunks\/app\/(api|sitemap\.xml|robots\.txt)\//.test(path)) continue;
  send(".next/static/" + path, "_next/static/" + path);
}
for (const file of readdirSync("public/clim")) {
  if (/^[a-z-]+\.(webp|avif)$/.test(file)) send("public/clim/" + file, "clim/" + file);
}
for (const path of ["geo/communes.json", "geo/vienne.svg", "assets/licence-serif.txt", "assets/licence-inter.txt", "assets/zod-LICENSE.txt"]) {
  send("public/" + path, path);
}
send("app/icon.svg", "icon.svg");
writeFileSync(join(build, "robots.txt"), "User-agent: *\nDisallow: /\n");
if (cloudflare) {
  writeFileSync(join(build, "_headers"), [
    "/*",
    "  X-Robots-Tag: noindex, nofollow",
    "  X-Content-Type-Options: nosniff",
    "  Referrer-Policy: strict-origin-when-cross-origin",
    "",
  ].join("\n"));
  // Ne pas servir l’accueil à la place des guides en brouillon ou de l’API.
  writeFileSync(join(build, "404.html"), '<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="robots" content="noindex"><title>Page introuvable</title><h1>Page introuvable</h1><a href="/">Retour à Poitou Clim°</a></html>');
}
writeFileSync(join(build, "index.html"), page);
for (const [, path] of page.matchAll(/(?:src|href)="\/(?!#)([^"?#]+)/g)) {
  assert.ok(existsSync(join(build, path)), "Fichier absent de l’export privé " + path);
}
if (existsSync(dest)) renameSync(dest, join(mkdtempSync("audit/ancien-export-"), "dist"));
renameSync(build, dest);
console.log("Démo exportée vers " + dest + ", noindex et collecte désactivée.");
