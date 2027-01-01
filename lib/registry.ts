import data from "../content/routes.json";
import site from "../content/site.json";
export { site };

export type Route = Omit<(typeof data)[number], "author" | "modified"> & {
  author: string | null;
  modified: string | null;
};

export const routes: Route[] = data;
export const home = routes[0];
export const canonical = (path: string) => site.origin + path;
export const primaryHost = new URL(site.origin).hostname;

function validDate(value: string | null) {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const time = Date.parse(value);
  return (
    time <= Date.now() && new Date(time).toISOString().slice(0, 10) === value
  );
}

export function published(r: Route) {
  return (
    r.status === "published" &&
    Boolean(r.author?.trim()) &&
    validDate(r.modified) &&
    r.sources.length > 0 &&
    r.sources.every(
      (s) =>
        s.label.trim() &&
        validDate(s.date) &&
        URL.canParse(s.url) &&
        new URL(s.url).protocol === "https:",
    )
  );
}

// Une incohérence éditoriale doit bloquer la compilation, jamais disparaître du XML en silence.
function checkRegistry() {
  if (
    new URL(site.origin).origin !== site.origin ||
    !site.origin.startsWith("https://") ||
    new Set([primaryHost, ...site.aliases]).size !== site.aliases.length + 1 ||
    home.path !== "/" ||
    home.kind !== "home"
  )
    throw Error("Origine, alias ou accueil invalides");

  for (const key of ["path", "h1", "title", "description", "query"] as const) {
    const values = routes.map((r) => r[key].trim().toLowerCase());
    if (values.includes("") || new Set(values).size !== routes.length)
      throw Error("Valeur absente ou répétée dans le registre pour " + key);
  }
  for (const r of routes) {
    if (
      r !== home &&
      (r.kind !== "guide" ||
        !/^\/[a-z0-9]+(?:-[a-z0-9]+)*\/$/.test(r.path) ||
        /^\/(?:api|admin|devis|quiz|preview|confirmation|formulaire|erreur|404)\/$/.test(
          r.path,
        ))
    )
      throw Error("Chemin non éditorial " + r.path);
    if (
      !["published", "draft"].includes(r.status) ||
      (r.status === "published" && !published(r)) ||
      (r.indexable && !published(r))
    )
      throw Error("Validation incomplète " + r.path);
    if (
      new Set(r.related).size !== r.related.length ||
      r.related.some((path) => !routes.some((t) => t !== r && t.path === path))
    )
      throw Error("Liens associés invalides " + r.path);
  }
}

checkRegistry();
export const live = routes.filter(published);
export const guides = live.filter((r) => r.kind === "guide");
if (live.length && !published(home)) throw Error("Publier d’abord l’accueil");
for (const g of guides) {
  if (
    !live.some((r) => r.related.includes(g.path)) ||
    guides.filter((r) => g.related.includes(r.path)).length < 2
  )
    throw Error("Maillage incomplet " + g.path);
}

// Les brouillons et copies de préproduction ne deviennent pas indexables via NODE_ENV.
export const production =
  process.env.POITOU_INDEXATION === "production" && published(home);
export const indexed = production ? live.filter((r) => r.indexable) : [];
export const url = (path: string) => (production ? canonical(path) : path);

export function destination(
  host: string,
  protocol: string,
  path: string,
  query: string,
  pages: Route[] = live,
) {
  const clean = path.endsWith("/") ? path : path + "/";
  if (!pages.some((r) => r.path === clean)) return null;
  if (
    site.aliases.includes(host) ||
    (host === primaryHost && (protocol !== "https:" || clean !== path))
  ) {
    return canonical(clean) + query;
  }
  return null;
}
