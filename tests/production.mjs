import {
  mkdtempSync,
  cpSync,
  symlinkSync,
  readFileSync,
  writeFileSync,
  readdirSync,
  rmSync,
} from "node:fs";
import { execFileSync, spawn } from "node:child_process";
import { resolve } from "node:path";
import { tmpdir } from "node:os";
import { once } from "node:events";
import { request } from "node:http";
import assert from "node:assert/strict";
const cwd = mkdtempSync(tmpdir() + "/pc86-fixture-");
let server;
try {
  for (const f of [
    "app",
    "components",
    "lib",
    "public",
    "content",
    "tests",
    "package.json",
    "next.config.mjs",
    "postcss.config.mjs",
    "tsconfig.json",
    "proxy.ts",
  ])
    cpSync(f, cwd + "/" + f, { recursive: true });
  symlinkSync(resolve("node_modules"), cwd + "/node_modules");
  const routes = JSON.parse(readFileSync("content/routes.json"));
  for (const r of routes)
    Object.assign(r, {
      status: "published",
      author: "Test local",
      modified: "2026-01-01",
      indexable: r !== routes.at(-1),
      sources: [
        { url: "https://example.org/", label: "Test", date: "2026-01-01" },
      ],
    });
  writeFileSync(cwd + "/content/routes.json", JSON.stringify(routes));
  for (const f of readdirSync(cwd + "/content/guides"))
    writeFileSync(
      cwd + "/content/guides/" + f,
      "Essai local.\n\n|Cas|Choix|\n|---|---|\n|Test|A|\n\n### Question A\nRéponse A\n\n### Question B\nRéponse B",
    );
  writeFileSync(
    cwd + "/content/evidence.json",
    JSON.stringify({
      brands: [],
      reviews: [],
      systems: ["sejour", "multi", "gainable"],
      callbackVerified: true,
      fastAppointmentVerified: false,
      installationVerified: false,
    }),
  );
  const env = {
    POITOU_LEADS_ENABLED: "true",
    ...process.env,
    NEXT_TELEMETRY_DISABLED: "1",
    SUPABASE_SECRET_KEY: "",
    SUPABASE_URL: "",
    CAPTURE_DIR: resolve("audit/refonte"),
    POITOU_INDEXATION: "production",
    SEO_PORT: "3188",
  };
  execFileSync("npm", ["run", "build"], { cwd, env, stdio: "inherit" });
  server = spawn(
    process.execPath,
    [
      "node_modules/next/dist/bin/next",
      "start",
      "-H",
      "127.0.0.1",
      "-p",
      "3188",
    ],
    { cwd, env },
  );
  server.stderr.pipe(process.stderr);
  await new Promise((ok, fail) => {
    server.once("exit", () =>
      fail(Error("Serveur de test arrêté avant démarrage")),
    );
    server.stdout.on("data", (data) => {
      if (data.toString().includes("Ready")) ok();
    });
  });
  execFileSync(process.execPath, ["tests/seo.mjs"], {
    cwd,
    env,
    stdio: "inherit",
  });
  execFileSync(process.execPath, ["tests/receipt.mjs"], {
    cwd,
    env,
    stdio: "inherit",
  });
  const check = (host, path, status, target) =>
    new Promise((ok, fail) => {
      request(
        { host: "127.0.0.1", port: 3188, path, headers: { host } },
        (res) => {
          try {
            assert.equal(res.statusCode, status, host + path);
            assert.equal(res.headers.location, target);
            res.resume();
            ok();
          } catch (e) {
            fail(e);
          }
        },
      )
        .on("error", fail)
        .end();
    });
  const { origin, aliases } = JSON.parse(readFileSync("content/site.json"));
  for (const host of [new URL(origin).hostname, ...aliases]) {
    for (const { path } of routes) {
      await check(host, path, 301, origin + path);
      if (path !== "/")
        await check(
          host,
          path.slice(0, -1) + "?utm_source=x",
          301,
          origin + path + "?utm_source=x",
        );
    }
    await check(host, "/inconnu/", 404);
  }
  await check("hebergeur.invalid", "/", 404);
  console.log(
    "13 routes simulées, alias HTTP, requête, 301 et hôte technique OK",
  );
} finally {
  if (server && server.exitCode === null && !server.signalCode) {
    server.kill();
    await once(server, "exit");
  }
  rmSync(cwd, { recursive: true, force: true });
}
