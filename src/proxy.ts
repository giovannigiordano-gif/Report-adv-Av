import { NextResponse, type NextRequest } from "next/server";

/** Gate leggero: senza cookie di sessione si va al login. La verifica vera è lato server (DAL/route handlers). */
export function proxy(req: NextRequest) {
  if (!req.cookies.get("av_session")?.value) {
    const url = req.nextUrl.clone();
    url.pathname = "/login";
    url.search = "";
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = { matcher: ["/((?!api|_next|brand|demo|login|icon.png|favicon.ico).*)"] };
