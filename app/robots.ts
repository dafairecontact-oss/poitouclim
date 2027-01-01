import type { MetadataRoute } from "next";
import { canonical, production } from "../lib/registry";

export default function robots(): MetadataRoute.Robots {
  if (!production) return { rules: { userAgent: "*", disallow: "/" } };
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/api/"] },
    sitemap: canonical("/sitemap.xml"),
  };
}
