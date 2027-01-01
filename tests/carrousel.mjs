import assert from "node:assert/strict";
import { webkit, devices } from "playwright-core";

// Une photo peut être décodée mais mesurer zéro pixel dans la grille WebKit.
const browser = await webkit.launch({ executablePath: process.env.WEBKIT_PATH });
try {
  const page = await browser.newPage({ ...devices["iPhone 13"], reducedMotion: "reduce" });
  page.setDefaultTimeout(5000);
  const frame = page.locator(".showcase");
  const image = frame.locator("img");
  const next = frame.getByRole("button", { name: "Image suivante" });
  const previous = frame.getByRole("button", { name: "Image précédente" });
  for (const width of [360, 390, 430, 440, 600, 601, 768, 849, 850]) {
    await page.setViewportSize({ width, height: 956 });
    await page.goto("http://127.0.0.1:3187/", { waitUntil: "networkidle" });
    await page.evaluate(() => document.fonts.ready);
    for (const [step, i] of [0, 1, 2, 3, 4, 5, 0, 5, 4].entries()) {
      if (step > 0) await (step <= 6 ? next : previous).tap();
      const expected = await page.locator(".mosaic button span").nth(i).innerText();
      await frame.locator(".photoLabel").filter({ hasText: expected }).waitFor();
      await image.evaluate((img) => img.decode());
      const photo = await image.boundingBox();
      assert.ok(photo && photo.height > 180, "Photo absente à " + width);
      if (width < 850) {
        const info = await page.locator(".micro").boundingBox();
        assert.ok(photo.y > info.y + info.height, "Chevauchement du formulaire");
        assert.ok(Math.abs(photo.width - (await page.locator(".hero").boundingBox()).width) < 1);
      }
      for (const el of [frame.locator(".photoLabel"), previous, next]) {
        const box = await el.boundingBox();
        assert.ok(box && box.x >= photo.x && box.y >= photo.y &&
          box.x + box.width <= photo.x + photo.width &&
          box.y + box.height <= photo.y + photo.height, "Commande hors photo à " + width);
      }
      if (i === 1) await page.screenshot({
        path: "audit/refonte/carrousel-" + width + ".png", scale: "css",
      });
    }
    console.log("WebKit", width, "six photos, légendes et commandes tactiles vérifiées");
  }
} finally {
  await browser.close();
}
