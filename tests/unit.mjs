import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import ts from "typescript";
import { createRequire } from "node:module";
const req = createRequire(new URL("../lib/site.js", import.meta.url));
function load(name) {
  const js = ts.transpileModule(readFileSync("lib/" + name + ".ts", "utf8"), {
    compilerOptions: {
      esModuleInterop: true,
      target: ts.ScriptTarget.ES2022,
      module: ts.ModuleKind.CommonJS,
    },
  }).outputText;
  const result = {};
  Function(
    "exports",
    "require",
    js,
  )(result, (id) => {
    if (id === "../content/sales") return load(id);
    return id.startsWith("./") ? load(id.slice(2)) : req(id);
  });
  return result;
}
const { routes, destination, site } = load("registry");
const { quizSchema } = load("quiz-schema");
const { prepare, save, supabaseStorage } = load("leads");
assert.equal(new Set(routes.map((r) => r.path)).size, routes.length);
for (const route of routes.slice(1)) {
  assert.match(route.path, /^\/[a-z0-9-]+\/$/);
  assert.ok(routes.some((r) => r !== route && r.related.includes(route.path)));
  assert.ok(
    new Set(route.related).size >= 2 &&
      route.related.every((p) =>
        routes.some((r) => r.path === p && r !== route),
      ),
  );
  const mdx = readFileSync(
    "content/guides" + route.path.slice(0, -1) + ".mdx",
    "utf8",
  );
  assert.ok(mdx.includes("|---") && mdx.split("### ").length >= 3);
  for (const host of site.aliases)
    assert.equal(
      destination(host, "https:", route.path, "?q=1", routes),
      site.origin + route.path + "?q=1",
    );
  assert.equal(
    destination("poitouclim.fr", "https:", route.path, "", routes),
    null,
  );
  assert.equal(
    destination("poitouclim.fr", "https:", route.path.slice(0, -1), "", routes),
    site.origin + route.path,
  );
}
const sample = {
  codePostal: "86000",
  codeInsee: "86194",
  commune: "Poitiers",
  typeLogement: "maison",
  statut: "proprietaire",
  nbPieces: "2",
  surface: "35-70",
  niveaux: "etage",
  echeance: "asap",
  contact: {
    prenom: "Test",
    tel: "06 00 00 00 00",
    email: "test@example.com",
    creneau: "matin",
  },
  meta: { pagePath: "/", variant: "A", consentRgpd: true },
};
const lead = prepare(quizSchema.parse(sample), new Date().toISOString());
assert.equal(lead.score, 11);
assert.equal(lead.contact.tel, "+33600000000");
assert.equal(lead.partner_id, null);
const seen = new Set();
const storage = {
  async saveWithOutbox(key) {
    if (seen.has(key)) return "duplicate";
    seen.add(key);
    return "created";
  },
};
assert.equal(
  await save("x", lead, {
    saveWithOutbox() {
      throw Error();
    },
  }),
  503,
);
assert.equal(await save("x", lead, storage), 201);
assert.equal(await save("x", lead, storage), 200);
console.log(
  "Registre, liens, alias HTTPS, normalisation, score et reprise simulée OK",
);
const app = {
  ...sample,
  typeLogement: "appartement",
  niveaux: "duplex",
  statut: "acquisition",
  surface: "inconnu",
  nbPieces: "inconnu",
  echeance: "plus-tard",
};
assert.equal(quizSchema.safeParse(app).success, true);
assert.equal(quizSchema.safeParse({ ...app, niveaux: "etage" }).success, false);
assert.equal(
  quizSchema.safeParse({ ...sample, niveaux: "rdc" }).success,
  false,
);
assert.equal(quizSchema.safeParse({ ...app, extra: true }).success, false);
assert.equal(
  quizSchema.safeParse({ ...app, meta: { ...app.meta, consentRgpd: false } })
    .success,
  false,
);
assert.equal(prepare(app, new Date().toISOString()).score, 3);
const { lookup, isLocal } = load("communes");
const index = JSON.parse(readFileSync("public/geo/communes.json", "utf8"));
global.window = { POITOU_COMMUNES: index };
assert.deepEqual(await lookup("86000"), [{ code: "86194", nom: "Poitiers" }]);
assert.equal((await lookup("86100")).length, 3);
assert.equal((await lookup("75001"))[0].nom, "Paris");
assert.ok((await lookup("20000")).some((r) => r.code.startsWith("2A")));
assert.equal(isLocal("86194"), true);
assert.equal(isLocal("75056"), false);
assert.deepEqual(await lookup("00000"), []);
assert.deepEqual(await lookup("8600"), []);
for (const [codePostal, towns] of Object.entries(index)) {
  for (const entry of towns) {
    assert.match(codePostal, /^\d{5}$/);
    assert.match(entry.slice(0, 5), /^\d[0-9AB]\d{3}$/);
    assert.match(entry.slice(5), /^[\p{L}\p{M} .()’'-]+$/u);
  }
}
delete global.window;
console.log("Logements, attribution et index des communes OK");

// Double du transport Supabase, aucune requête réseau.
const initialFetch = global.fetch;
const env = process.env;
try {
  process.env = {
    POITOU_LEADS_ENABLED: "false",
    SUPABASE_URL: "https://test-local.supabase.co",
    SUPABASE_SECRET_KEY: "sb_secret_test",
  };
  assert.equal(supabaseStorage(), undefined);
  process.env.POITOU_LEADS_ENABLED = "true";
  const store = supabaseStorage();
  assert.ok(store);
  const id = crypto.randomUUID();
  for (const [result, expected] of [
    ["created", 201],
    ["duplicate", 200],
    ["conflict", 409],
    ["rate_limited", 429],
    ["unknown", 503],
    ["outage", 503],
  ]) {
    let received;
    global.fetch = async (url, options) => {
      received = { url, options };
      return Response.json(result, { status: result === "outage" ? 500 : 200 });
    };
    assert.equal(await save(id, lead, store), expected);
    assert.equal(
      received.url,
      "https://test-local.supabase.co/rest/v1/rpc/pc_create_lead",
    );
    assert.equal(received.options.redirect, "error");
    assert.equal(received.options.headers.apikey, "sb_secret_test");
    assert.deepEqual(JSON.parse(received.options.body), {
      request_key: id,
      dossier: lead,
    });
  }
} finally {
  global.fetch = initialFetch;
  process.env = env;
}
console.log("RPC Supabase simulée, réponses strictes et mode désactivé OK");

// Tester la limite d'instance sans épuiser le quota du serveur ouvert pour les essais.
const endpoint = ts.transpileModule(
  readFileSync("app/api/lead/route.ts", "utf8"),
  {
    compilerOptions: {
      target: ts.ScriptTarget.ES2022,
      module: ts.ModuleKind.CommonJS,
      esModuleInterop: true,
    },
  },
).outputText;
const handlers = {};
Function(
  "exports",
  "require",
  endpoint,
)(handlers, (id) =>
  id.startsWith("../../../lib/") ? load(id.split("/").at(-1)) : req(id),
);
const base = "http://127.0.0.1:3187";
for (let i = 1; i <= 41; i++) {
  const response = await handlers.POST(
    new Request(base + "/api/lead", {
      method: "POST",
      headers: {
        host: "127.0.0.1:3187",
        origin: base,
        "content-type": "application/json",
        "idempotency-key": crypto.randomUUID(),
      },
      body: JSON.stringify(sample),
    }),
  );
  assert.equal(response.status, i <= 40 ? 503 : 429);
  if (i === 41) assert.equal(response.headers.get("retry-after"), "60");
}
console.log(
  "Débit maximal par instance et délai de reprise contrôlés hors réseau",
);
const analytics = load("analytics"),
  events = [];
analytics.measure("hero_view", "A", false);
analytics.setMeasurementConsent(true, (value) => events.push(value));
analytics.measure("quiz_step_complete", "B", false, 2);
analytics.setMeasurementConsent(false);
analytics.measure("lead_submit", "B", false, 8);
assert.deepEqual(events, [
  { event: "quiz_step_complete", variant: "B", step: 2, mode: "test" },
]);
console.log(
  "Mesure anonyme : consentement, données autorisées et retrait vérifiés",
);
