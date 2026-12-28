import { createServerClient } from "@supabase/ssr"
import { type NextRequest, NextResponse } from "next/server"

import { AUTH_COOKIE, SUPABASE_KEY, SUPABASE_URL } from "./lib/auth-config"

// Runs before each page: refreshes the session, and sends anyone signed out to
// /auth. It keeps people out of pages, not out of data: row level security
// decides that, per table.
export default async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request })
  const supabase = createServerClient(SUPABASE_URL, SUPABASE_KEY, {
    cookieOptions: AUTH_COOKIE,
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (values, headers) => {
        for (const { name, value } of values) request.cookies.set(name, value)
        response = NextResponse.next({ request })
        for (const { name, value, options } of values) {
          response.cookies.set(name, value, options)
        }
        for (const [name, value] of Object.entries(headers)) {
          response.headers.set(name, value)
        }
      },
    },
  })
  // Nothing between creating the client and this: it refreshes the session.
  const { data } = await supabase.auth.getClaims()
  const isSignedIn = Boolean(data?.claims)
  const isAuthPage = request.nextUrl.pathname === "/auth"
  if (isSignedIn !== isAuthPage) return response
  const redirect = NextResponse.redirect(
    new URL(isSignedIn ? "/" : "/auth", request.url)
  )
  // The refreshed session goes along.
  for (const cookie of response.cookies.getAll()) redirect.cookies.set(cookie)
  return redirect
}

export const config = {
  // Every page, not files.
  matcher: ["/((?!_next/|.*\\.[^/]+$).*)"],
}
