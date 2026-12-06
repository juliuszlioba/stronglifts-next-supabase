import { type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/proxy";

export async function proxy(request: NextRequest) {
  return await updateSession(request);
}

export const config = {
  matcher: [
    /*
     * Match all request paths except for the ones starting with:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - api/keep-alive (scheduled job, checks its own secret)
     * - apple-icon, robots.txt, manifest.webmanifest (public metadata files)
     * - image files
     */
    "/((?!_next/static|_next/image|api/keep-alive|apple-icon|robots\\.txt$|manifest\\.webmanifest$|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
