import { consentText, type Projet } from "./quiz-schema";
import site from "../content/site.json";

export function prepare({ contact, meta, ...quiz }: Projet, clickedAt: string) {
  // Le secteur est indicatif. Le score classe les rappels, sans exclure une réponse.
  const score =
    (quiz.codeInsee.startsWith("86") && site.towns.includes(quiz.commune)
      ? 3
      : 0) +
    (quiz.statut === "proprietaire" ? 2 : 0) +
    { asap: 4, "3-mois": 3, "6-mois": 1, "plus-tard": 0, renseigne: 0 }[
      quiz.echeance
    ] +
    (["2", "3", "4+"].includes(quiz.nbPieces) ? 2 : 0);
  return {
    lead_id: crypto.randomUUID(),
    created_at: new Date().toISOString(),
    quiz,
    contact: {
      ...contact,
      tel: contact.tel.replace(/[ .-]/g, "").replace(/^0/, "+33"),
    },
    meta: { ...meta, clickedAt, version: "devis-v2", consentText },
    score,
    temperature: score >= 8 ? "chaud" : score >= 4 ? "tiède" : "froid",
    status: "nouveau",
    partner_id: null,
    commission_ht_estimee: null,
  };
}

export type Lead = ReturnType<typeof prepare>;
type Result = "created" | "duplicate" | "conflict" | "rate_limited";
export interface Storage {
  saveWithOutbox(key: string, lead: Lead): Promise<Result>;
}
export interface Queue {
  retry(id: string, after: Date): Promise<void>;
  alert(id: string): Promise<void>;
}
export interface InternalCRM {
  create(lead: Lead): Promise<void>;
}

// Cette fonction est appelée exclusivement par la route serveur après ses contrôles.
export function supabaseStorage(): Storage | undefined {
  const origin = process.env.SUPABASE_URL;
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (
    process.env.POITOU_LEADS_ENABLED !== "true" ||
    !origin ||
    !/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(origin) ||
    !secret?.startsWith("sb_secret_")
  )
    return;
  return {
    async saveWithOutbox(key, lead) {
      const result = await fetch(origin + "/rest/v1/rpc/pc_create_lead", {
        method: "POST",
        headers: { "Content-Type": "application/json", apikey: secret },
        cache: "no-store",
        redirect: "error",
        signal: AbortSignal.timeout(7000),
        body: JSON.stringify({ request_key: key, dossier: lead }),
      });
      if (!result.ok) throw Error("Stockage indisponible");
      const status: unknown = await result.json();
      if (
        status === "created" ||
        status === "duplicate" ||
        status === "conflict" ||
        status === "rate_limited"
      )
        return status;
      throw Error("Enregistrement non confirmé");
    },
  };
}

export async function save(key: string, lead: Lead, storage?: Storage) {
  if (!storage) return 503;
  try {
    return (
      { created: 201, duplicate: 200, conflict: 409, rate_limited: 429 }[
        await storage.saveWithOutbox(key, lead)
      ] ?? 503
    );
  } catch {
    return 503;
  }
}
