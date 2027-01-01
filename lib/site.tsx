import type { Metadata } from "next";
import {
  canonical,
  home,
  indexed,
  production,
  published,
  site,
  type Route,
} from "./registry";
export * from "./registry";

const image = {
  url: canonical("/clim/partage.webp"),
  width: 1200,
  height: 630,
  alt: "Climatisation réversible murale dans un séjour",
};

export function meta(r: Route): Metadata {
  return {
    title: r.title,
    description: r.description,
    robots: {
      index: indexed.some((p) => p.path === r.path),
      follow: production && published(r),
    },
    alternates: { canonical: canonical(r.path) },
    openGraph: {
      type: r.kind === "home" ? "website" : "article",
      url: canonical(r.path),
      title: r.title,
      description: r.description,
      locale: "fr_FR",
      siteName: site.name,
      images: [image],
    },
    twitter: {
      card: "summary_large_image",
      title: r.title,
      description: r.description,
      images: [image.url],
    },
  };
}

export function Graph({ route }: { route: Route }) {
  const org = { "@id": canonical("/#organisation") };
  const website = { "@id": canonical("/#website") };
  const service = { "@id": canonical("/#service") };
  const breadcrumb = { "@id": canonical(route.path + "#fil") };
  const page = {
    "@id": canonical(route.path),
    url: canonical(route.path),
    name: route.h1,
    description: route.description,
    inLanguage: "fr-FR",
    isPartOf: website,
    dateModified: route.modified ?? undefined,
    publisher: org,
    image: image.url,
  };
  const graph = [
    { "@type": "Organization", ...org, name: site.name, url: canonical("/") },
    {
      "@type": "WebSite",
      ...website,
      url: canonical("/"),
      name: site.name,
      publisher: org,
    },
    ...(route.kind === "home"
      ? [
          { "@type": "WebPage", ...page, mainEntity: service },
          {
            "@type": "Service",
            ...service,
            name: "Mise en relation pour la pose de climatisation réversible",
            provider: org,
            areaServed: site.verifiedAreas.length
              ? site.verifiedAreas
              : undefined,
          },
        ]
      : [
          {
            "@type": "WebPage",
            ...page,
            breadcrumb,
            author: route.author
              ? { "@type": "Person", name: route.author }
              : undefined,
            citation: route.sources.map((s) => s.url),
          },
          {
            "@type": "BreadcrumbList",
            ...breadcrumb,
            itemListElement: [home, route].map((r, i) => ({
              "@type": "ListItem",
              position: i + 1,
              name: i ? r.h1 : "Accueil",
              item: canonical(r.path),
            })),
          },
        ]),
  ];
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{
        __html: JSON.stringify({
          "@context": "https://schema.org",
          "@graph": graph,
        }).replace(/</g, "\\u003c"),
      }}
    />
  );
}
