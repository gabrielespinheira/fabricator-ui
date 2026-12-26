import { createServerClient } from "@supabase/ssr"
import { cookies } from "next/headers"

import type { Database } from "__BACKEND_TYPES__"
import { AUTH_COOKIE, SUPABASE_KEY, SUPABASE_URL } from "./auth-config"

/**
 * Supabase as the person asking, for Server Components, actions and route
 * handlers. Check who they are with supabase.auth.getClaims(), which verifies
 * the token; getSession() only reads the cookie.
 */
export async function createSupabaseServer() {
  const store = await cookies()
  return createServerClient<Database>(SUPABASE_URL, SUPABASE_KEY, {
    cookieOptions: AUTH_COOKIE,
    cookies: {
      getAll: () => store.getAll(),
      setAll: (values) => {
        try {
          for (const { name, value, options } of values) {
            store.set(name, value, options)
          }
        } catch {
          // A Server Component can't set cookies; proxy.ts refreshes them.
        }
      },
    },
  })
}
