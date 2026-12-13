import { NextResponse, type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/proxy";

const PROTECTED = ["/admin", "/superadmin", "/play", "/round", "/me", "/cuenta"];

export async function proxy(request: NextRequest) {
  const { response, userId } = await updateSession(request);

  // Chequeo optimista: la autorización real la hacen las páginas (requireUser) y RLS.
  // Jugar también requiere cuenta: las rondas siempre quedan guardadas en ella.
  const { pathname, search } = request.nextUrl;
  if (!userId && PROTECTED.some((p) => pathname === p || pathname.startsWith(`${p}/`))) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = `?next=${encodeURIComponent(pathname + search)}`;
    return NextResponse.redirect(url);
  }
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icon.svg|manifest.webmanifest|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)"],
};
