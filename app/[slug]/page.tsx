import { readFileSync } from "node:fs";
import { notFound } from "next/navigation";
import { guides, meta, Graph, url } from "../../lib/site";
type Props = { params: Promise<{ slug: string }> };
export const dynamicParams = false;
export function generateStaticParams() {
  return guides.map((g) => ({ slug: g.path.slice(1, -1) }));
}
async function find({ params }: Props) {
  const { slug } = await params;
  return guides.find((g) => g.path === "/" + slug + "/") ?? notFound();
}
export async function generateMetadata(props: Props) {
  return meta(await find(props));
}
export default async function Guide(props: Props) {
  const g = await find(props);
  const content = readFileSync(
    "content/guides" + g.path.slice(0, -1) + ".mdx",
    "utf8",
  );
  const links = guides.filter((x) => g.related.includes(x.path));
  if (
    !content.trim() ||
    links.length < 2 ||
    !content.includes("|---") ||
    content.split("### ").length < 3
  )
    throw Error("Guide incomplet " + g.path);
  const image =
    g.path === "/unite-exterieure-climatisation/"
      ? "exterieur"
      : g.path === "/climatisation-3-chambres/"
        ? "chambre"
        : g.path === "/climatisation-maison-etage/"
          ? "etage"
          : "sejour";
  const size = "(min-width: 760px) 700px, calc(100vw - 40px)";
  return (
    <article
      className="guide"
      style={{
        maxWidth: "46rem",
        margin: "3rem auto",
        paddingInline: "1.25rem",
        overflowWrap: "anywhere",
      }}
    >
      <Graph route={g} />
      <div id="fil" role="navigation" aria-label="Fil d’Ariane">
        <a href={url("/")}>Accueil</a> / <span aria-current="page">{g.h1}</span>
      </div>
      <h1>{g.h1}</h1>
      <p>
        Par {g.author} · Mis à jour le{" "}
        <time dateTime={g.modified ?? undefined}>
          {new Intl.DateTimeFormat("fr-FR", {
            dateStyle: "long",
            timeZone: "UTC",
          }).format(new Date(g.modified!))}
        </time>
      </p>
      <a className="primary" href={url("/#devis")}>
        Demander un devis
      </a>
      <figure style={{ margin: "1.5rem 0" }}>
        <picture>
          <source
            type="image/avif"
            srcSet={`/clim/${image}-sm.avif 640w, /clim/${image}.avif 1280w`}
            sizes={size}
          />
          <img
            alt={
              image === "exterieur"
                ? "Groupe extérieur de climatisation"
                : "Climatisation murale dans un logement"
            }
            src={`/clim/${image}.webp`}
            srcSet={`/clim/${image}-sm.webp 640w, /clim/${image}.webp 1280w`}
            sizes={size}
            width="1280"
            height={image === "sejour" ? 1280 : 853}
            style={{
              width: "100%",
              height: "auto",
              aspectRatio: "16 / 9",
              objectFit: "cover",
              objectPosition: "center top",
            }}
          />
        </picture>
      </figure>
      {content
        .trim()
        .split(/\n\n+/)
        .map((part, i) => {
          if (part.startsWith("## ")) return <h2 key={i}>{part.slice(3)}</h2>;
          if (part.startsWith("### ")) {
            const [q, ...a] = part.slice(4).split("\n");
            return (
              <details key={i}>
                <summary>{q}</summary>
                <p>{a.join(" ")}</p>
              </details>
            );
          }
          if (part.startsWith("|"))
            return (
              <table key={i}>
                <tbody>
                  {part
                    .split("\n")
                    .filter((row) => !row.startsWith("|---"))
                    .map((row, j) => (
                      <tr key={j}>
                        {row
                          .slice(1, -1)
                          .split("|")
                          .map((cell, k) =>
                            j ? (
                              <td key={k}>{cell}</td>
                            ) : (
                              <th key={k} scope="col">
                                {cell}
                              </th>
                            ),
                          )}
                      </tr>
                    ))}
                </tbody>
              </table>
            );
          return <p key={i}>{part}</p>;
        })}
      <h2>Sources</h2>
      {g.sources.map((s) => (
        <p key={s.url}>
          <a href={s.url}>{s.label}</a> · Référence relevée le{" "}
          <time dateTime={s.date}>{s.date}</time>
        </p>
      ))}
      <h2>Pour aller plus loin</h2>
      {links.map((x) => (
        <p key={x.path}>
          <a href={url(x.path)}>{x.h1}</a>
        </p>
      ))}
      <a className="primary" href={url("/#devis")}>
        Demander un devis
      </a>
    </article>
  );
}
