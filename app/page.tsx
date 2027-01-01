import Quiz from "../components/quiz";
import { Photo } from "../components/Photos";
import { Showcase } from "../components/Showcase";
import { Icon } from "../components/Art";
import { Brands, Reviews } from "../components/Evidence";
import evidence from "../content/evidence.json";
import { benefits, faq, journey } from "../content/sales";
import { liveLeads, availableSystems } from "../lib/readiness";
import { home, meta, Graph, url, guides, production } from "../lib/site";
export const generateMetadata = () => meta(home);
const related = guides.filter((g) => home.related.includes(g.path));
function CTA({
  label = "Demander un devis",
  text = false,
}: {
  label?: string;
  text?: boolean;
}) {
  return (
    <a className={text ? "link" : "primary"} href={url("/#devis")}>
      {label}
      <Icon name="arrow" size={19} />
    </a>
  );
}
export default function Home() {
  const systems = availableSystems;
  const installationVerified = !production || evidence.installationVerified;
  return (
    <>
      <link
        rel="preload"
        as="image"
        href="/clim/sejour-sm.avif"
        type="image/avif"
        media="(max-width: 560px)"
        fetchPriority="high"
      />
      <Graph route={home} />
      <section className="hero wrap" aria-label="Demande de devis">
        <Quiz live={liveLeads} />
        <Showcase />
      </section>
      <div className="band">
        <ul className="wrap">
          <li>
            <Icon name="free" />
            Demande gratuite
          </li>
          <li>
            <Icon name="safe" />
            Sans engagement
          </li>
          <li>
            <Icon name="time" />
            {evidence.callbackVerified
              ? "Rappel sous 24 h ouvrées"
              : "Créneau de rappel au choix"}
          </li>
          <li>
            <Icon name="calendar" />
            {!production || evidence.fastAppointmentVerified
              ? "Prise de RDV rapide"
              : "Visite sur rendez-vous"}
          </li>
        </ul>
      </div>
      <section className="wrap section split benefits">
        <div>
          <p className="kicker">Au quotidien</p>
          <h2>
            Une seule installation.
            <br />
            <em>Deux saisons de confort.</em>
          </h2>
          <p className="intro">
            Une pompe à chaleur air-air réversible rafraîchit votre intérieur en
            été et diffuse de l’air chaud en hiver.
          </p>
          <CTA text />
        </div>
        <div className="benefitList">
          {benefits.map(([icon, title, body]) => (
            <div key={title}>
              <Icon name={icon} size={26} />
              <h3>{title}</h3>
              <p>{body}</p>
            </div>
          ))}
        </div>
      </section>
      {systems.length > 0 && (
        <section className="wrap section ruled" id="solutions">
          <p className="kicker">Nos solutions</p>
          <h2>
            Quelle climatisation pour <em>votre logement ?</em>
          </h2>
          <p className="note">
            {!production && "Trois configurations à comparer. "} La
            disponibilité des équipements et la faisabilité de la pose sont à
            confirmer pour votre adresse.
          </p>
          <div className="systems">
            {systems.map(([room, name, usage, desc]) => (
              <div key={room}>
                <Photo room={room} />
                <div>
                  <small>{usage}</small>
                  <h3>{name}</h3>
                  <p>{desc}</p>
                  <CTA text />
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
      <Brands />
      <section id="garanties" className="ink">
        <div className="wrap section split">
          <div>
            <p className="kicker">Nos garanties</p>
            <h2>
              Pourquoi choisir
              <br />
              <em>Poitou Clim° ?</em>
            </h2>
            <p className="intro">
              Nous avons réuni un réseau d’installateurs partenaires dans la
              Vienne pour vous éviter de multiplier les appels.
            </p>
            <CTA />
          </div>
          <ol className="lines">
            <li>
              <h3>
                {installationVerified
                  ? "Des installateurs assurés et habilités"
                  : "Un projet étudié sur place"}
              </h3>
              <p>
                {installationVerified
                  ? "Nos partenaires sont formés à la pose et à la mise en service de climatisations réversibles."
                  : "Lors de la visite, vous choisissez avec l’installateur les pièces à équiper et l’emplacement des unités."}
              </p>
            </li>
            <li>
              <h3>
                {installationVerified
                  ? "Une réponse rapide"
                  : "Un rendez-vous selon vos disponibilités"}
              </h3>
              <p>
                {installationVerified
                  ? "Dès votre demande, nous consultons les disponibilités dans votre secteur pour vous proposer un rendez-vous au plus tôt."
                  : "Au téléphone, nous faisons le point sur vos disponibilités et les créneaux de visite dans votre secteur."}
              </p>
            </li>
            <li>
              <h3>Un devis au juste prix</h3>
              <p>
                Nous recherchons le meilleur prix pour votre installation.
                Votre devis détaille le matériel, la pose et la mise en service.
              </p>
            </li>
          </ol>
        </div>
      </section>
      <section id="galerie" className="wrap section">
        <p className="kicker">Exemples d’implantation</p>
        <h2>
          Où placer <em>votre climatisation ?</em>
        </h2>
        <Showcase gallery />
      </section>
      <section className="wrap section split ruled" id="installation">
        <div>
          <p className="kicker">L’installation</p>
          <h2>
            Comment obtenir
            <br />
            <em>votre devis ?</em>
          </h2>
          <CTA />
        </div>
        <ol className="lines">
          {journey.map(([title, text]) => (
            <li key={title}>
              <h3>{title}</h3>
              <p>{text}</p>
            </li>
          ))}
        </ol>
      </section>
      <Reviews />
      <section className="regional">
        <div id="secteur" className="wrap split section">
          <div>
            <p className="kicker">Votre secteur · 86</p>
            <h2>
              Votre projet de climatisation <em>dans la Vienne.</em>
            </h2>
            <p>
              Vous habitez à Poitiers, Buxerolles, Migné-Auxances ou dans les
              environs ? Indiquez votre code postal pour connaître les
              disponibilités dans votre secteur.
            </p>
            <p>
              Vous pouvez aussi faire une demande à Chasseneuil-du-Poitou,
              Jaunay-Marigny, Naintré, Châtellerault ou dans une commune
              voisine. Nous vous confirmons les possibilités d’intervention
              lors du rappel.
            </p>
            <CTA text label="Demander un devis" />
          </div>
          <figure>
            <picture>
              <img
                loading="lazy"
                src="/geo/vienne.svg"
                alt="Carte de la Vienne avec Poitiers et Châtellerault comme repères géographiques"
                width={600}
                height={530}
              />
            </picture>
            <figcaption>
              Repères géographiques · IGN BD CARTO®, data.gouv.fr et API
              Découpage administratif, 2026
            </figcaption>
          </figure>
        </div>
      </section>
      <section className="wrap section split" id="faq">
        <div>
          <p className="kicker">Questions fréquentes</p>
          <h2>
            Avant de choisir
            <br />
            <em>votre climatisation.</em>
          </h2>
        </div>
        <div>
          {faq.map(([title, answer, source, href]) => (
            <details key={title}>
              <summary>{title}</summary>
              <p>
                {answer} {source && <a href={href}>{source}</a>}
              </p>
            </details>
          ))}
        </div>
      </section>
      {related.length > 0 && (
        <section className="wrap section ruled">
          <h2>Préparer la visite</h2>
          <div className="guides">
            {related.map((g) => (
              <a href={url(g.path)} key={g.path}>
                {g.h1}
              </a>
            ))}
          </div>
        </section>
      )}
      <section className="wrap final">
        <h2>
          Prêt à faire installer <em>votre climatisation ?</em>
        </h2>
        <p>
          Décrivez votre logement en quelques clics et demandez votre devis
          personnalisé.
        </p>
        <CTA label="Demander mon devis gratuit" />
      </section>
    </>
  );
}
