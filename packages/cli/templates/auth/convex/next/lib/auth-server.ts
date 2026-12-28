// Convex Auth on the Next.js server. The refresh token stays in an httpOnly
// cookie, so JavaScript in the browser never sees it.
// https://docs.convex.dev/auth/convex-auth/ssr-nextjs/setup

import { setupConvexAuthServer } from "@convex-dev/auth/ssr"
import { setupConvexAuthNextjs } from "@convex-dev/auth/ssr/nextjs"

import { api } from "__BACKEND_API__"

const convexUrl =
  __BACKEND_URL__

/** The handlers in app/auth/signin, refresh and signout. */
export const authHandlers = setupConvexAuthServer({
  convexUrl,
  refreshSession: api.auth.refreshSession,
  signOut: api.auth.signOut,
  // Every function that signs someone in. The route refuses any other.
  signIn: [
    api.auth.signInWithEmailPassword,
    api.auth.completeSignUpWithEmailPassword,
    api.auth.completePasswordRecovery,
  ],
  cookieOptions: { secure: process.env.NODE_ENV === "production" },
})

/**
 * In a Server Component, isAuthenticatedNextjs() says whether someone is signed
 * in, and convexAuthNextjsAccessToken() is the token preloadQuery takes.
 */
export const {
  convexAuthNextjsProxy,
  nextjsProxyRedirect,
  convexAuthNextjsAccessToken,
  isAuthenticatedNextjs,
  ConvexAuthNextjsServerProvider,
} = setupConvexAuthNextjs({
  convexUrl,
  refreshSession: api.auth.refreshSession,
  isAuthenticated: api.auth.isAuthenticated,
})
