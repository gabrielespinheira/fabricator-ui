import { convexAuthNextjsProxy, nextjsProxyRedirect } from "./lib/auth-server"

// Runs before each page: refreshes the session, and sends anyone signed out to
// /auth. It keeps people out of pages, not out of data: check who is asking in
// each Convex function, with getAuthUserId(ctx).
export default convexAuthNextjsProxy(async (request, { isAuthenticated }) => {
  const { pathname, search } = request.nextUrl
  const isAuthPage = pathname === "/auth"
  const isSignedIn = await isAuthenticated()
  if (!isSignedIn && !isAuthPage) return nextjsProxyRedirect(request, "/auth")
  // An emailed link has a query of its own, and finishes first.
  if (isSignedIn && isAuthPage && !search) {
    return nextjsProxyRedirect(request, "/")
  }
})

export const config = {
  // Not the auth handlers, which set their own cookies, nor files.
  matcher: ["/((?!auth/(?:signin|refresh|signout)$|_next/|.*\\.[^/]+$).*)"],
}
