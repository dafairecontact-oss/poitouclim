import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import sharp from "sharp";
const root = "audit/refonte/";
const url = "http://127.0.0.1:3187/";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const p = await browser.newPage({ reducedMotion: "reduce" });
  const issues = [];
  p.on("pageerror", (err) => issues.push(err.message));
  for (const [width, height] of [
    [1440, 900],
    [390, 844],
    [360, 740],
    [430, 932],
    [768, 1024],
    [1024, 768],
    [1110, 978],
    [1920, 1080],
  ]) {
    await p.setViewportSize({ width, height });
    await p.goto(url);
    await p.evaluate(() => document.fonts.ready);
    await p.evaluate(async () => {
      for (const img of document.images) {
        img.loading = "eager";
        await img.decode();
      }
    });
    const box = await p.locator(".buildings").boundingBox();
    const scroll = await p.evaluate(() => document.documentElement.scrollWidth);
    console.log(
      width,
      "contenu",
      scroll,
      "fin du premier choix",
      Math.round(box.y + box.height),
      "sur",
      height,
    );
    if (scroll > width || box.y + box.height > height) issues.push(width);
    await p.screenshot({ path: root + "accueil-" + width + ".png" });
    if ([1440, 390].includes(width)) {
      const shot = await p.screenshot({
        fullPage: true,
        path: root + "page-" + width + ".png",
      });
      await sharp(shot)
        .resize(width === 390 ? 180 : 490)
        .png()
        .toFile("/private/tmp/pc86page" + width + ".png");
    }
    if (width === 1440) {
      await p.addStyleTag({
        content:
          ".hero{grid-template-columns:.98fr 1fr}.pitch{order:2}.showcase{order:1}",
      });
      await p.screenshot({ path: root + "comparaison-droite.png" });
    }
    if ([390, 1110].includes(width)) {
      const section = p.locator("#garanties");
      const rect = await section.boundingBox();
      const capture = await p.screenshot({ fullPage: true, animations: "disabled" });
      await sharp(capture).extract({
        left: Math.round(rect.x), top: Math.round(rect.y),
        width: Math.round(rect.width), height: Math.round(rect.height),
      }).toFile(root + "garanties-" + width + ".png");
      if (width === 390) await p.locator(".menu summary").click();
      await p.locator('header a[href$="#garanties"]:visible').click();
      await p.waitForURL((u) => u.hash === "#garanties");
      const header = await p.locator("header").boundingBox();
      assert.ok((await section.boundingBox()).y >= header.y + header.height);
    }
  }
  await p.setViewportSize({ width: 390, height: 844 });
  for (const v of ["B", "C"]) {
    await p.goto(url + "?variante=" + v, { waitUntil: "networkidle" });
    await p.screenshot({ path: root + "variante-" + v + ".png" });
    assert.ok(await p.locator(".buildings").isVisible());
  }
  await p.setViewportSize({ width: 1440, height: 900 });
  await p.goto(url);
  await p.evaluate(() => (document.documentElement.style.zoom = "200%"));
  console.log(
    "Zoom CSS 200%",
    await p.evaluate(() => document.documentElement.scrollWidth),
  );
  assert.deepEqual(issues, []);
} finally {
  await browser.close();
}
