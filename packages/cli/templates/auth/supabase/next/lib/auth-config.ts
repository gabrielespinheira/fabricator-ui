/** How the browser, the proxy and the server reach the same Supabase session. */
export const SUPABASE_URL =
  __BACKEND_URL__

// The local stack's publishable key: public, and the same on every machine.
export const SUPABASE_KEY =
  __BACKEND_KEY__

/** One name, whichever host the page is opened on. */
export const AUTH_COOKIE = { name: "sb-auth" }
