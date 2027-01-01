// CP vers listes « code INSEE (5 caractères) suivi du nom ». Source et millésime dans SERVEUR.md.
export type IndexCommunes = Record<string, string[]>;
declare global {
  interface Window {
    POITOU_COMMUNES?: IndexCommunes;
  }
}

let chargement: Promise<IndexCommunes> | undefined;
async function chargerIndex(): Promise<IndexCommunes> {
  if (typeof window !== "undefined" && window.POITOU_COMMUNES)
    return window.POITOU_COMMUNES;
  const response = await fetch("/geo/communes.json");
  if (!response.ok) throw new Error("Données géographiques indisponibles");
  return response.json();
}

export function isLocal(codeInsee: string) {
  return /^86\d{3}$/.test(codeInsee);
}

// Le navigateur ne transmet ni saisie ni coordonnées à un prestataire de géocodage.
export async function lookup(
  codePostal: string,
): Promise<{ nom: string; code: string }[]> {
  if (!/^\d{5}$/.test(codePostal)) return [];
  chargement ??= chargerIndex().catch((error: unknown) => {
    chargement = undefined;
    throw error;
  });
  const index = await chargement;
  return (index[codePostal] ?? []).map((row) => ({
    code: row.slice(0, 5),
    nom: row.slice(5),
  }));
}
