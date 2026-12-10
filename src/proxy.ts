import { NextResponse, type NextRequest } from "next/server";

/** Gate leggero: senza cookie di sessione si va al login. La verifica vera è lato server (DAL/route handlers). */
export function proxy(req: NextRequest) {
  if (!req.cookies.get("av_session")?.value) {
    const url = req.nextUrl.clone();
    const back = req.nextUrl.pathname === "/oauth/authorize" ? req.nextUrl.pathname + req.nextUrl.search : null; // dopo il login si torna all'autorizzazione Claude
    url.pathname = "/login";
    url.search = back ? `?next=${encodeURIComponent(back)}` : "";
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = { matcher: ["/((?!api|_next|brand|demo|login|guida|icon.png|favicon.ico|\\.well-known).*)"] };
