// Exécution uniquement sur la copie jetable de tests/production.mjs.
// Aucune requête ne doit quitter la machine, tous les POST sont interceptés.
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { resolve } from "node:path";
const base = "http://127.0.0.1:3188";
const out = process.env.CAPTURE_DIR;
if (!out) throw Error("Lancer depuis tests/production.mjs");
const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    serviceWorkers: "block",
  });
  page.setDefaultTimeout(5000);
  const calls = [];
  await page.route("**/*", (route) => {
    const req = route.request();
    if (req.url() === base + "/api/lead" && req.method() === "POST") {
      calls.push(req.headers()["idempotency-key"]);
      return route.fulfill({
        status: calls.length === 1 ? 503 : calls.length === 2 ? 200 : 201,
        headers: calls.length === 3 ? { "X-Lead-Recorded": "true" } : {},
        body: "",
      });
    }
    if (req.method() !== "GET" || new URL(req.url()).origin !== base)
      return route.abort();
    return route.continue();
  });
  await page.goto(base, { waitUntil: "networkidle" });
  await page.locator(".buildings button").first().click();
  for (let i = 0; i < 5; i++) {
    await page.waitForTimeout(280);
    await page.locator(".answers button").first().click();
  }
  await page.locator("#cp").fill("86000");
  await page.locator("#commune").waitFor();
  await page.locator("form .primary").click();
  for (const [field, value] of Object.entries({
    prenom: "Test",
    email: "test@example.com",
    tel: "0600000000",
  }))
    await page.locator("[name=" + field + "]").fill(value);
  await page.locator("[name=creneau]").selectOption("matin");
  assert.equal(
    await page.locator("form button.primary + .fine").innerText(),
    "Demande gratuite et sans engagement.",
  );
  const privacy = page.locator("form details");
  assert.equal(await privacy.getAttribute("open"), null);
  await privacy.locator("summary").click();
  assert.match(await privacy.innerText(), /un seul installateur.*accord distinct/);
  await privacy.locator("summary").click();
  await page.locator("[name=accord]").check();
  await page.locator("form .primary").click();
  await page
    .getByText("Enregistrement non confirmé.", { exact: false })
    .waitFor();
  assert.equal(await page.locator("[name=tel]").inputValue(), "0600000000");
  assert.equal(
    await page.getByText("Votre demande de devis a bien été reçue.").count(),
    0,
  );
  await page.screenshot({ path: resolve(out, "erreur-serveur-simulee.png") });
  await page.locator("form .primary").click();
  await page.getByText("Enregistrement non confirmé.", { exact: false }).waitFor();
  assert.equal(await page.getByText("Votre demande de devis a bien été reçue.").count(), 0);
  await page.locator("form .primary").click();
  await page.getByText("Votre demande de devis a bien été reçue.").waitFor();
  assert.equal(calls.length, 3);
  assert.ok(calls[0] && new Set(calls).size === 1);
  await page.screenshot({
    path: resolve(out, "confirmation-201-simulee.png"),
    animations: "disabled",
  });
  console.log(
    "Playwright : 503, 200 sans reçu puis 201 avec reçu simulés, aucune perte, même clé, confirmation uniquement après succès confirmé.",
  );
} finally {
  await browser.close();
}
