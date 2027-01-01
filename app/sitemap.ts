import type { MetadataRoute } from "next";
import { canonical, indexed } from "../lib/registry";

// Les réponses HTTP du build final sont contrôlées par tests/seo.mjs.
export default function sitemap(): MetadataRoute.Sitemap {
  return indexed.map((r) => ({
    url: canonical(r.path),
    lastModified: r.modified ?? undefined,
  }));
}
