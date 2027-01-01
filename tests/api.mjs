import assert from "node:assert/strict";

// Exclusivement l'instance de test locale. Jamais de clé cloud.
const origin = "http://127.0.0.1:3187";
const sample = {
  codePostal: "86000",
  codeInsee: "86194",
  commune: "Poitiers",
  typeLogement: "maison",
  statut: "proprietaire",
  niveaux: "plusieurs",
  nbPieces: "inconnu",
  surface: "inconnu",
  echeance: "6-mois",
  contact: {
    prenom: "Test",
    tel: "+33 6 00 00 00 00",
    email: "test@example.com",
    creneau: "matin",
  },
  meta: { pagePath: "/", consentRgpd: true, variant: "B" },
};
const key = crypto.randomUUID();
async function check(status, data = sample, headers = {}) {
  const res = await fetch(origin + "/api/lead", {
    method: "POST",
    redirect: "error",
    headers: {
      origin,
      "content-type": "application/json",
      "idempotency-key": key,
      ...headers,
    },
    body: typeof data === "string" ? data : JSON.stringify(data),
  });
  assert.equal(res.status, status);
  assert.equal(await res.text(), "");
  assert.equal(res.headers.get("cache-control"), "no-store");
}
await check(403, sample, { origin: "https://example.org" });
await check(415, sample, { "content-type": "text/plain" });
await check(400, sample, { "idempotency-key": "invalide" });
await check(400, sample, { "x-submitted-at": "invalide" });
await check(400, "{");
await check(413, "x".repeat(8193));
for (const update of [
  { website: "robot" },
  { extra: "x" },
  { codePostal: "86100" },
  { codeInsee: "86066" },
  { commune: "Test" },
  { typeLogement: "appartement" },
  { contact: { ...sample.contact, email: "test@" } },
  { contact: { ...sample.contact, tel: "000" } },
  { meta: { ...sample.meta, consentRgpd: false } },
  { meta: { ...sample.meta, pagePath: "/inconnu/" } },
])
  await check(422, { ...sample, ...update });
await check(503, sample, { "x-submitted-at": new Date().toISOString() });
await check(503, sample);
await check(503, {
  ...sample,
  website: "",
  commune: "Paris",
  codeInsee: "75056",
  codePostal: "75001",
  typeLogement: "appartement",
  niveaux: "duplex",
});
console.log(
  "19 POST factices locaux, refus, géographie, panne, reprise sans envoi OK",
);
