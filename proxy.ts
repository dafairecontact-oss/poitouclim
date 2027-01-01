import { NextResponse, type NextRequest } from "next/server";
import { destination, primaryHost, production } from "./lib/registry";

export function proxy(req: NextRequest) {
  const host = req.headers.get("host")?.toLowerCase().split(":")[0] ?? "";
  if (["localhost", "127.0.0.1"].includes(host)) {
    const response = NextResponse.next();
    if (!production) response.headers.set("X-Robots-Tag", "noindex, nofollow");
    return response;
  }

  if (production) {
    const { pathname, search, protocol } = req.nextUrl;
    if (req.method === "GET" || req.method === "HEAD") {
      const target = destination(host, protocol, pathname, search);
      if (target) return NextResponse.redirect(target, 301);
    }
    if (host === primaryHost && protocol === "https:")
      return NextResponse.next();
  }
  return new NextResponse(null, {
    status: 404,
    headers: { "X-Robots-Tag": "noindex" },
  });
}
