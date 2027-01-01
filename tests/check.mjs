import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { mkdirSync, appendFileSync, writeFileSync } from "node:fs";
import { resolve, sep } from "node:path";

const origin = "http://127.0.0.1:3187";
const cloudflare = process.env.TEST_PREVIEW === "cloudflare";
const preview = cloudflare || process.env.TEST_PREVIEW === "1";
const dist = resolve(cloudflare ? "dist" : "previsualisation/dist");
const out = preview ? "audit/refonte/export" : "audit/refonte";
mkdirSync(out, { recursive: true });
const logfile = out + "/parcours.log";
writeFileSync(
  logfile,
  new Date().toISOString() + " · Chrome local, données fictives\n",
);
function log(msg) {
  console.log(msg);
  appendFileSync(logfile, msg + "\n");
}

const browser = await chromium.launch({ channel: "chrome" });
const forbidden = [],
  faults = [];
const opts = {
  viewport: { width: 390, height: 844 },
  reducedMotion: "reduce",
  serviceWorkers: "block",
};
async function open(js = true) {
  const page = await browser.newPage({ ...opts, javaScriptEnabled: js });
  page.setDefaultTimeout(6500);
  page.on("pageerror", (e) => faults.push(e.message));
  // Aucune donnée ne quitte le navigateur, même si la destination de collecte est configurée par erreur.
  await page.route("**/*", (route) => {
    const req = route.request(),
      url = new URL(req.url());
    if (
      url.origin !== origin ||
      !["GET", "HEAD"].includes(req.method()) ||
      url.pathname.startsWith("/api/")
    ) {
      forbidden.push(req.method() + " " + url.pathname);
      return route.abort();
    }
    if (preview) {
      const path = resolve(dist, url.pathname === "/" ? "index.html" : url.pathname.slice(1));
      assert.ok(path.startsWith(dist + sep));
      return route.fulfill({ path });
    }
    return route.continue();
  });
  const result = await page.goto(origin, { waitUntil: "networkidle" });
  assert.equal(result.status(), 200);
  await page.evaluate(() => document.fonts.ready);
  return page;
}

const shot = (page, name) =>
  page.screenshot({ path: out + "/" + name + ".png", animations: "disabled" });
const focusIs = async (loc) => {
  await loc
    .page()
    .waitForFunction(
      (el) => document.activeElement === el,
      await loc.elementHandle(),
      { timeout: 1800 },
    );
  assert.ok(
    await loc.evaluate((el) => document.activeElement === el),
    "Focus attendu sur " + loc,
  );
};
const waitStep = async (p, step) => {
  const marker = step === 9 ? "Fin du parcours" : "Étape " + step + " sur 8";
  await p
    .locator("#tunnel[open] .toolbar strong")
    .filter({ hasText: marker })
    .waitFor();
  await p.locator("#titre-etape:focus").waitFor();
  assert.equal(
    await p.locator("#tunnel form input[name=tel]").count(),
    step === 8 ? 1 : 0,
  );
};
const selected = (p, n) => p.locator("#tunnel .answers button").nth(n);
const gap = (p) => p.waitForTimeout(255); // Verrou anti-double-clic de 230 ms.
const city = (p) => p.locator("#commune");
const form = (p) => p.locator("#tunnel form");
const field = (p, name) => form(p).locator('[name="' + name + '"]');
const send = (p) => form(p).locator("button.primary");
const names = [
  "logement",
  "pieces",
  "surface",
  "configuration",
  "propriete",
  "delai",
  "commune",
  "coordonnees",
  "confirmation",
];
const saveStep = (p, n) => shot(p, "etape-0" + n + "-" + names[n - 1]);

async function noScript() {
  const page = await open(false);
  assert.match(await page.locator("#devis").innerText(), /Activez JavaScript/);
  const items = await page.locator("#faq details").all();
  assert.equal(items.length, 13);
  for (const row of items) {
    await row.locator("summary").click();
    await row.locator("p").waitFor();
    assert.ok((await row.locator("p").innerText()).trim().length > 20);
    await row.locator("summary").press("Enter");
    assert.equal(await row.locator("p").isVisible(), false);
  }
  await page.close();
  log("Sans JavaScript, aide visible et 13 questions ouvertes puis refermées.");
}

async function controls(p) {
  const menu = p.locator(".menu summary");
  await menu.click();
  await menu.press("Escape");
  assert.equal(await p.locator(".menu[open]").count(), 0);
  for (const a of await p.locator(".menu a").all()) {
    await menu.click();
    const hash = new URL(await a.getAttribute("href"), origin).hash;
    await a.click();
    await p.waitForURL((u) => u.hash === hash);
    assert.equal(await p.locator(".menu[open]").count(), 0);
  }
  const gallery = p.locator(".mosaic button");
  const viewer = p.locator(".viewer");
  assert.equal(await gallery.count(), 6);
  const checkPicture = async (scope, i) => {
    const image = scope.locator("img");
    const alt = await gallery.nth(i).locator("img").getAttribute("alt");
    await image.evaluate((img) => img.decode());
    assert.equal(await image.getAttribute("alt"), alt);
    if (scope === viewer) {
      assert.equal(
        await viewer.locator(".viewbar span").innerText(),
        await gallery.nth(i).locator("span").innerText(),
      );
    }
  };
  const top = p.locator(".showcase");
  await checkPicture(top, 0);
  for (let i = 1; i <= 6; i++) {
    await top.getByRole("button", { name: "Image suivante" }).click();
    await checkPicture(top, i % 6);
  }
  await top.getByRole("button", { name: "Image précédente" }).click();
  await checkPicture(top, 5);
  for (let i = 0; i < 6; i++) {
    await gallery.nth(i).click();
    await viewer.waitFor();
    await checkPicture(viewer, i);
    if (i === 0) {
      await p.keyboard.press("ArrowLeft");
      await checkPicture(viewer, 5);
      await p.keyboard.press("ArrowRight");
      await checkPicture(viewer, 0);
      await viewer.getByRole("button", { name: "Image suivante" }).click();
      await checkPicture(viewer, 1);
      await shot(p, "galerie-chambre");
      await viewer.getByRole("button", { name: "Image précédente" }).click();
      await checkPicture(viewer, 0);
      await shot(p, "galerie");
      await p.keyboard.press("Escape");
    } else
      await viewer.getByRole("button", { name: "Fermer la galerie" }).click();
    await viewer.waitFor({ state: "hidden" });
  }
  const links = await p.locator('a[href$="#devis"]:visible').all();
  assert.ok(links.length >= 8);
  for (const a of links) {
    await a.click();
    await focusIs(p.locator(".buildings button").first());
  }
  log(
    "Menu mobile, six images, commandes clavier de la galerie et " +
      links.length +
      " liens de devis vérifiés.",
  );
}

async function keyboard(p) {
  const key = (name) => p.keyboard.press(name);
  // Démarrage au clavier depuis le premier élément de navigation.
  await saveStep(p, 1);
  for (
    let i = 0;
    i < 18 && !(await p.locator(".buildings button:focus").count());
    i++
  )
    await key("Tab");
  await focusIs(p.locator(".buildings button").first());
  await key("Enter");
  for (let n = 2; n <= 6; n++) {
    await waitStep(p, n);
    await saveStep(p, n);
    const option = [2, 2, 1, 0, 1][n - 2];
    for (let i = 0; i <= option; i++) await key("Tab");
    await focusIs(selected(p, option));
    await gap(p);
    await key("Enter");
  }
  await waitStep(p, 7);
  await key("Tab");
  await focusIs(p.locator("#cp"));
  await p.keyboard.type("86100");
  await city(p).waitFor();
  assert.equal(await city(p).inputValue(), "");
  await key("Tab");
  await focusIs(city(p));
  await p.keyboard.type("ch");
  assert.equal(await city(p).inputValue(), "86066");
  await saveStep(p, 7);
  await key("Tab");
  await focusIs(send(p));
  await key("Enter");
  await waitStep(p, 8);
  const resume = await p.locator("#tunnel .summary").textContent();
  for (const part of [
    "Maison",
    "Trois pièces",
    "70 à 110 m²",
    "Maison à étage",
    "Propriétaire",
    "3 prochains mois",
    "Châtellerault (86100)",
  ])
    assert.ok(resume.includes(part), part);
  await saveStep(p, 8);
  assert.equal(
    await form(p).locator("button.primary + .fine").innerText(),
    "Demande gratuite et sans engagement.",
  );
  assert.ok(await p.locator("#tunnel .demo").isVisible());
  for (let i = 0; i < 8; i++) await key("Tab"); // Les sept réponses du récapitulatif restent modifiables au clavier.
  for (const [name, value] of [
    ["prenom", "Test"],
    ["tel", "+33 6 00 00 00 00"],
    ["email", "test@example.com"],
  ]) {
    await focusIs(field(p, name));
    await p.keyboard.type(value);
    await key("Tab");
  }
  await focusIs(field(p, "creneau"));
  await p.keyboard.type("s");
  await key("Tab");
  await focusIs(field(p, "accord"));
  assert.equal(await field(p, "accord").isChecked(), false);
  await key("Tab");
  await focusIs(send(p));
  await shot(p, "envoi-devis");
  await key("Enter");
  await form(p).getByRole("alert").filter({ hasText: "rappel" }).waitFor();
  await focusIs(field(p, "accord"));
  await shot(p, "erreur-refus-rappel");
  await key("Space");
  await key("Tab");
  await key("Enter");
  await finish(p, true);
  log(
    "Parcours clavier complet à 390 px, étapes 1 à 9, récapitulatif, refus du rappel puis accord explicite.",
  );
}
async function finish(p, keyboardOnly = false) {
  await waitStep(p, 9);
  assert.match(
    await p.locator("#titre-etape").innerText(),
    /Simulation terminée. Aucun envoi effectué/,
  );
  assert.equal(await p.locator("#tunnel ol li").count(), 3);
  assert.ok(!p.url().includes("example.com"));
  if (keyboardOnly) {
    await saveStep(p, 9);
    await p.keyboard.press("Tab");
    await focusIs(p.locator("#tunnel .screen button.primary"));
    await p.keyboard.press("Enter");
  } else await p.locator("#tunnel .screen button.primary").click();
  await p.locator(".buildings button").first().waitFor();
}

const towns = [
  ["86000", "86194", "Poitiers"],
  ["86360", "86163", "Montamisé"],
  ["86100", "86066", "Châtellerault"],
  ["79000", "79191", "Niort"],
  ["86440", "86158", "Migné-Auxances"],
];
const choose = async (p, i) => {
  await gap(p);
  await selected(p, i).click();
};
async function simulation(p, i) {
  const flat = i % 2 === 1,
    edge = i === 1;
  const start = p.locator(".buildings button");
  if (edge) {
    await start.first().dblclick();
    await gap(p);
    await waitStep(p, 2);
    for (const answer of [0, 1, 2]) await choose(p, answer);
    await waitStep(p, 5);
    for (let j = 0; j < 4; j++)
      await p.locator("#tunnel .toolbar .back").click();
    await start.nth(1).waitFor();
    await gap(p);
  }
  await start.nth(+flat).click();
  log(
    "Contrôle du parcours " +
      (i + 1) +
      " · " +
      (flat ? "appartement" : "maison"),
  );
  const answers = [
    i % 5,
    (i + 2) % 5,
    Math.floor(i / 2) % (flat ? 4 : 3),
    i % 3,
    (i + 1) % 5,
  ];
  for (let n = 2; n <= 6; n++) {
    try {
      await waitStep(p, n);
    } catch (error) {
      console.log(
        "échec",
        i,
        n,
        await p.locator("#devis").innerText(),
        await p.locator("#tunnel").getAttribute("open"),
        await p.locator(".toolbar").count(),
        faults,
      );
      await shot(p, "diagnostic-" + i);
      throw error;
    }
    if (n === 4) {
      assert.equal(await p.locator(".answers button").count(), flat ? 4 : 3);
      if (edge)
        assert.equal(
          await p.locator(".answers [aria-pressed=true]").count(),
          0,
        );
    }
    await choose(p, answers[n - 2]);
  }
  await waitStep(p, 7);
  const cp = p.locator("#cp");
  const [postal, code, label] = towns[i % towns.length];
  if (edge) {
    await cp.fill("ab12");
    assert.equal(await cp.inputValue(), "12");
    await send(p).click();
    await form(p).getByRole("alert").waitFor();
    await shot(p, "erreur-code-incomplet");
    await cp.fill("00000");
    await form(p)
      .getByRole("status")
      .filter({ hasText: "introuvable" })
      .waitFor();
    await shot(p, "erreur-code-inconnu");
  }
  if (i === 2) {
    // Dans un onglet neuf, simuler uniquement la première réponse du fichier géographique.
    await p.route(
      origin + "/geo/communes.json",
      (route) => route.fulfill({ status: 503, body: "" }),
      { times: 1 },
    );
  }
  await cp.fill(postal);
  if (i === 2) {
    const retry = form(p).getByRole("button", { name: "Réessayer" });
    await retry.waitFor();
    await shot(p, "erreur-chargement-communes");
    await retry.click();
  }
  await city(p).waitFor();
  if (edge) {
    await send(p).click();
    await form(p)
      .getByRole("alert")
      .filter({ hasText: "Choisissez" })
      .waitFor();
    await shot(p, "erreur-commune");
  }
  if ((await city(p).locator("option").count()) > 2)
    await city(p).selectOption(code);
  assert.equal(await city(p).inputValue(), code);
  assert.equal(
    (await form(p).locator(".hint").innerText()).includes("hors de la Vienne"),
    postal === "79000",
  );
  await send(p).click();
  await waitStep(p, 8);
  const summary = p.locator("#tunnel .summary");
  assert.ok(
    (await summary.textContent()).includes(label + " (" + postal + ")"),
  );
  if (answers[0] === 4)
    assert.match(await summary.innerText(), /Pièces à préciser/);
  if (answers[1] === 4)
    assert.match(await summary.innerText(), /Surface à préciser/);
  assert.equal(await field(p, "prenom").inputValue(), "");
  assert.equal(await field(p, "accord").isChecked(), false);
  if (edge) {
    await field(p, "prenom").fill("5");
    await field(p, "tel").fill("00");
    await field(p, "email").fill("test@");
    await send(p).click();
    await form(p).getByRole("alert").nth(4).waitFor();
    await focusIs(field(p, "prenom"));
    await shot(p, "erreur-coordonnees");
  }
  await field(p, "prenom").fill("Test");
  await field(p, "tel").fill(i % 2 ? "06 00 00 00 00" : "+33600000000");
  await field(p, "email").fill("test@example.com");
  await field(p, "creneau").selectOption(
    ["matin", "apres-midi", "fin-journee", "peu-importe"][i % 4],
  );
  if (edge) {
    await form(p).locator("summary").click();
    await form(p).locator("details[open] p").waitFor();
    await summary.locator("button").last().click();
    await waitStep(p, 7);
    assert.equal(await city(p).inputValue(), code);
    await send(p).click();
    await waitStep(p, 8);
    await p.locator("#tunnel .round").click();
    await p.locator(".final a").click();
    await waitStep(p, 8);
    assert.equal(await field(p, "email").inputValue(), "test@example.com");
    await p.keyboard.press("Escape");
    await p.locator("#devis button").click();
    await waitStep(p, 8);
    assert.equal(await field(p, "creneau").inputValue(), "apres-midi");
    await shot(p, "reprise-coordonnees");
  }
  await field(p, "accord").check();
  await send(p).click();
  await finish(p);
}

try {
  await noScript();
  const page = await open();
  await keyboard(page);
  await controls(page);
  await simulation(page, 1);
  log(
    "Double clic, changement maison vers appartement, erreurs postales et de contact, modification, fermeture et reprise vérifiés.",
  );
  await page.close();
  // Trois onglets isolés. Le verrou réel reste actif pendant chaque choix.
  await Promise.all(
    [2, 3, 4].map(async (first) => {
      const p = await open();
      for (let i = first; i < 20; i += 3) await simulation(p, i);
      await p.close();
    }),
  );
  assert.deepEqual(forbidden, []);
  assert.deepEqual(faults, []);
  log(
    "20 simulations terminées, dont des codes partagés et une commune voisine. Aucun POST ni appel externe, aucune exception de page.",
  );
} catch (error) {
  log("Échec du scénario : " + error.stack);
  throw error;
} finally {
  await browser.close();
}
