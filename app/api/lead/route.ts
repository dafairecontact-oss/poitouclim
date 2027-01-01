import { readFileSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";
import type { IndexCommunes } from "../../../lib/communes";
import { quizSchema } from "../../../lib/quiz-schema";
import { prepare, save, supabaseStorage } from "../../../lib/leads";
import { liveLeads } from "../../../lib/readiness";
import { site, home, published, routes } from "../../../lib/registry";

let until = 0,
  count = 0;
let communes: IndexCommunes | undefined;
const byteLimit = 8192;
const respond = (status: number) =>
  new Response(null, {
    status,
    headers: [200, 201].includes(status)
      ? { "Cache-Control": "no-store", "X-Lead-Recorded": "true" }
      : status === 429
        ? { "Cache-Control": "no-store", "Retry-After": "60" }
        : { "Cache-Control": "no-store" },
  });

export async function POST(req: Request) {
  const host = req.headers.get("host") ?? "";
  const origin = req.headers.get("origin");
  const canonical =
    host === new URL(site.origin).host && origin === site.origin;
  const local =
    /^(127\.0\.0\.1|localhost)(:\d+)?$/.test(host) &&
    origin === "http://" + host;
  if (!local && !canonical) return respond(403);
  if (
    req.headers.get("content-type")?.split(";")[0].trim() !== "application/json"
  )
    return respond(415);
  if (Date.now() > until) {
    until = Date.now() + 60000;
    count = 0;
  }
  if (++count > 40) return respond(429);
  const key = req.headers.get("idempotency-key");
  if (!key || !z.uuid().safeParse(key).success) return respond(400);
  const click = req.headers.get("x-submitted-at") ?? new Date().toISOString();
  if (
    !z.iso.datetime().safeParse(click).success ||
    Date.parse(click) > Date.now() + 300000
  )
    return respond(400);
  if (Number(req.headers.get("content-length")) > byteLimit)
    return respond(413);
  const reader = req.body?.getReader();
  if (!reader) return respond(400);
  let body = "";
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let bytes = 0;
  let payload: unknown;
  try {
    while (true) {
      const chunk = await reader.read();
      if (chunk.done) break;
      bytes += chunk.value.byteLength;
      if (bytes > byteLimit) {
        await reader.cancel();
        return respond(413);
      }
      body += decoder.decode(chunk.value, { stream: true });
    }
    payload = JSON.parse(body + decoder.decode());
  } catch {
    return respond(400);
  }
  if (typeof payload === "object" && payload && "website" in payload) {
    if (payload.website !== "") return respond(422);
    Reflect.deleteProperty(payload, "website");
  }
  const validation = quizSchema.safeParse(payload);
  if (!validation.success) return respond(422);
  const project = validation.data;
  if (
    !routes.some(
      (r) => r.path === project.meta.pagePath && (r === home || published(r)),
    )
  )
    return respond(422);
  try {
    communes ??= JSON.parse(
      readFileSync(join(process.cwd(), "public/geo/communes.json"), "utf8"),
    ) as IndexCommunes;
    if (
      !communes[project.codePostal]?.includes(
        project.codeInsee + project.commune,
      )
    )
      return respond(422);
  } catch {
    return respond(503);
  }
  // Aucun accès Supabase pour localhost, les brouillons ou une démo non configurée.
  if (!canonical || !liveLeads) return respond(503);
  return respond(await save(key, prepare(project, click), supabaseStorage()));
}
