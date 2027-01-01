export const steps = [
  {
    key: "typeLogement",
    title: "Quel logement souhaitez-vous équiper ?",
    options: { maison: "Maison", appartement: "Appartement" },
  },
  {
    key: "nbPieces",
    title: "Combien de pièces souhaitez-vous climatiser ?",
    options: {
      "1": "Une pièce",
      "2": "Deux pièces",
      "3": "Trois pièces",
      "4+": "Quatre pièces ou plus",
      inconnu: "Je ne sais pas encore",
    },
  },
  {
    key: "surface",
    title: "Quelle surface souhaitez-vous climatiser ?",
    options: {
      "<35": "Moins de 35 m²",
      "35-70": "De 35 à moins de 70 m²",
      "70-110": "De 70 à 110 m²",
      ">110": "Plus de 110 m²",
      inconnu: "Je ne sais pas",
    },
  },
  {
    key: "niveaux",
    title: "Comment votre logement est-il configuré ?",
    options: {
      "plain-pied": "Plain-pied",
      etage: "Maison à étage",
      plusieurs: "Plusieurs niveaux",
    },
  },
  {
    key: "statut",
    title: "Êtes-vous propriétaire de votre logement ?",
    options: {
      proprietaire: "Oui",
      acquisition: "En cours d’acquisition",
      locataire: "Non, je suis locataire",
    },
  },
  {
    key: "echeance",
    title: "Quand souhaitez-vous faire installer votre climatisation ?",
    options: {
      asap: "Dès que possible",
      "3-mois": "Dans les 3 prochains mois",
      "6-mois": "Dans les 6 prochains mois",
      "plus-tard": "Plus tard",
      renseigne: "Je me renseigne",
    },
  },
  {
    key: "commune",
    title: "Où souhaitez-vous faire installer votre climatisation ?",
    options: {},
  },
  { key: "contact", title: "Votre demande de devis", options: {} },
];
export function options(n: number, flat: boolean): Record<string, string> {
  if (flat && n === 3)
    return {
      rdc: "Rez-de-chaussée",
      bas: "Premier ou deuxième étage",
      haut: "Troisième étage ou plus",
      duplex: "Duplex",
    };
  return { ...steps[n]?.options } as Record<string, string>;
}
export const variants = {
  A: [
    "Faites installer votre",
    "climatisation réversible.",
    "Profitez d’un logement frais en été et confortable en hiver. Demandez gratuitement votre devis personnalisé.",
  ],
  B: [
    "Un été au frais,",
    "un hiver au chaud.",
    "Une climatisation réversible pour rafraîchir ou chauffer vos pièces. Demandez gratuitement votre devis de pose.",
  ],
  C: [
    "Des nuits plus fraîches",
    "pour toute la famille.",
    "Climatisez une chambre ou tout l’étage. Demandez votre devis personnalisé pour une climatisation réversible.",
  ],
};
