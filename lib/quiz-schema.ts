import { z } from "zod";

export const niveauxMaison = ["plain-pied", "etage", "plusieurs"] as const;
export const niveauxAppartement = ["rdc", "bas", "haut", "duplex"] as const;
const attribution = z
  .string()
  .regex(/^[A-Za-z0-9._-]{1,80}$/)
  .optional();

export const quizSchema = z
  .strictObject({
    codePostal: z.string().regex(/^\d{5}$/),
    codeInsee: z.string().regex(/^\d[0-9AB]\d{3}$/),
    commune: z
      .string()
      .trim()
      .min(1)
      .max(64)
      .regex(/^[\p{L}\p{M} .()’'-]+$/u),
    typeLogement: z.enum(["maison", "appartement"]),
    statut: z.enum(["proprietaire", "acquisition", "locataire"]),
    nbPieces: z.enum(["1", "2", "3", "4+", "inconnu"]),
    surface: z.enum(["<35", "35-70", "70-110", ">110", "inconnu"]),
    niveaux: z.enum([...niveauxMaison, ...niveauxAppartement]),
    echeance: z.enum(["asap", "3-mois", "6-mois", "plus-tard", "renseigne"]),
    contact: z.strictObject({
      prenom: z
        .string()
        .trim()
        .min(2)
        .max(40)
        .regex(/^\p{L}[\p{L}\p{M} .’'-]+$/u),
      tel: z
        .string()
        .trim()
        .regex(/^(?:\+33[ .-]?|0)[1-9](?:[ .-]?\d{2}){4}$/),
      email: z.string().trim().email().max(254),
      creneau: z.enum(["peu-importe", "matin", "apres-midi", "fin-journee"]),
    }),
    meta: z.strictObject({
      pagePath: z
        .string()
        .regex(/^\/(?:[a-z0-9-]+\/)*$/)
        .max(160),
      referrer: z
        .string()
        .regex(/^[a-z0-9.-]{1,128}$/i)
        .optional(),
      utmSource: attribution,
      utmMedium: attribution,
      utmCampaign: attribution,
      variant: z.enum(["A", "B", "C"]),
      consentRgpd: z.literal(true),
    }),
  })
  .refine(
    ({ typeLogement, niveaux }) =>
      (typeLogement === "maison" ? niveauxMaison : niveauxAppartement).some(
        (x) => x === niveaux,
      ),
    {
      path: ["niveaux"],
      message: "Sélectionnez une configuration adaptée au logement.",
    },
  );
export type Projet = z.infer<typeof quizSchema>;
export { consentText } from "./consent";
