import { Menu } from "../components/Navigation";
import { Icon } from "../components/Art";
import local from "next/font/local";
import { liveLeads, availableSystems } from "../lib/readiness";
import { site, guides, url } from "../lib/site";
import "./global.css";
const sans = local({
  src: [
    { path: "../public/assets/400-fr.woff2", weight: "400" },
    { path: "../public/assets/600-fr.woff2", weight: "600" },
  ],
  variable: "--inter",
});
const serif = local({
  src: [
    { path: "../public/assets/serif-fr.woff2", weight: "400" },
    { path: "../public/assets/ital-fr.woff2", weight: "400", style: "italic" },
  ],
  variable: "--instrument",
});
export const metadata = {
  metadataBase: new URL(site.origin),
  robots: { index: false, follow: false },
};
function Brand() {
  return (
    <a className="brand" href={url("/")}>
      {site.name}
      <i aria-hidden>°</i>
    </a>
  );
}
function Links() {
  return (
    <>
      {availableSystems.length > 0 && (
        <a href={url("/#solutions")}>Nos solutions</a>
      )}
      <a href={url("/#installation")}>L’installation</a>
      <a href={url("/#garanties")}>Nos garanties</a>
      <a href={url("/#faq")}>Questions fréquentes</a>
    </>
  );
}
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr">
      <body className={sans.variable + " " + serif.variable}>
        <a className="skip" href="#contenu">
          Aller au contenu
        </a>
        <header>
          <nav className="wrap" aria-label="Principale">
            <Brand />
            <div className="desktopLinks">
              <Links />
            </div>
            <a className="primary" href={url("/#devis")}>
              Demander un devis <Icon name="arrow" size={18} />
            </a>
            <Menu>
              <Links />
            </Menu>
          </nav>
        </header>
        <main id="contenu">{children}</main>
        <footer>
          <div className="wrap">
            <div className="foot">
              <div>
                <Brand />
                <p>Climatisation réversible dans la Vienne (86)</p>
              </div>
              <div>
                <Links />
              </div>
              <div>
                <a href={url("/#secteur")}>Votre secteur</a>
                <a href={url("/#galerie")}>Exemples d’implantation</a>
                <a href={url("/#devis")}>Demander un devis</a>
                <a href="#confidentialite">Confidentialité</a>
              </div>
            </div>
            {guides.length > 0 && (
              <div className="guides">
                {guides.map((g) => (
                  <a href={url(g.path)} key={g.path}>
                    {g.h1}
                  </a>
                ))}
              </div>
            )}
            <div className="legal" id="confidentialite">
              <p>
                <strong>Poitou Clim</strong> est un service de mise en relation
                rémunéré par l’installateur partenaire si le projet aboutit.
                L’installateur établit le devis, réalise les travaux et les
                facture.
              </p>
              <p>
                {liveLeads ? (
                  <>
                    <strong>Confidentialité.</strong> Poitou Clim utilise vos
                    réponses pour traiter la demande de devis et organiser votre
                    rappel.
                  </>
                ) : (
                  <>
                    <strong>Confidentialité · Démonstration.</strong> Utilisez
                    des données fictives. Les réponses restent dans cet onglet
                    jusqu’au rechargement. Aucun envoi réel.
                  </>
                )}
              </p>
            </div>
          </div>
        </footer>
      </body>
    </html>
  );
}
