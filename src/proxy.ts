import { NextResponse, type NextRequest } from "next/server";

const supportHost = "support.sundaylabs.co.jp";
const supportFiles = new Map([
  ["/", "/app/support.html"],
  ["/privacy", "/app/privacy.html"],
  ["/terms", "/app/terms.html"],
  ["/deletion", "/app/deletion.html"],
  ["/support.css", "/app/support.css"],
  ["/support.js", "/app/support.js"],
]);

function supportResponse(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const file = supportFiles.get(pathname);
  if (file) {
    const url = request.nextUrl.clone();
    url.pathname = file;
    return NextResponse.rewrite(url);
  }
  // Preserve relative links in the existing articles and search results.
  for (const [route, target] of supportFiles) {
    if (pathname === target || pathname === target.slice("/app".length)) {
      return NextResponse.redirect(`https://${supportHost}${route}${search}`, 308);
    }
  }
  if (pathname === "/images/sl-favicon.png" || pathname === "/favicon.ico") {
    return NextResponse.next();
  }
  // Never serve corporate pages or API endpoints on the support host.
  return new NextResponse(null, { status: 404 });
}

const retiredHosts = new Set([
  "ashitanorobotics.co.jp",
  "www.ashitanorobotics.co.jp",
  "ashitano-robotics-v1.vercel.app",
]);

export function proxy(request: NextRequest) {
  const host = (request.headers.get("host") ?? request.nextUrl.host)
    .split(":")[0]
    .toLowerCase()
    .replace(/\.$/, "");

  if (host === supportHost) return supportResponse(request);

  // Installed apps and existing store listings still use the original URLs.
  if ((host === "sundaylabs.co.jp" || host === "www.sundaylabs.co.jp") &&
      (request.method === "GET" || request.method === "HEAD")) {
    const { pathname, search } = request.nextUrl;
    for (const [route, file] of supportFiles) {
      if (pathname === file && file.endsWith(".html")) {
        return NextResponse.redirect(`https://${supportHost}${route}${search}`, 308);
      }
    }
  }

  if (!retiredHosts.has(host)) {
    const response = NextResponse.next();
    if (host.endsWith(".vercel.app")) response.headers.set("X-Robots-Tag", "noindex");
    return response;
  }

  // Keep crawling available so search engines can observe the permanent removal.
  if (request.nextUrl.pathname === "/robots.txt") {
    return new NextResponse("User-agent: *\nAllow: /\n", {
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    });
  }

  return new NextResponse(
    '<!doctype html><html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>公開終了</title></head><body><main><h1>このサイトは公開を終了しました。</h1><p>このページはご利用いただけません。</p></main></body></html>',
    {
      status: 410,
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "X-Robots-Tag": "noindex",
        "Cache-Control": "public, max-age=300",
      },
    },
  );
}
