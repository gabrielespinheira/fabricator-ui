import { convexAuthProvider } from "@convex-dev/auth/server"
import type { AuthConfig } from "convex/server"

const provider = convexAuthProvider()

/**
 * Convex checks each session with keys it serves itself. In Docker its published
 * port doesn't exist inside the container, where it listens on 3210. An address
 * that isn't this computer's stays as it is.
 */
function getKeysUrl(url: string) {
  return url.replace(/^http:\/\/(127\.0\.0\.1|localhost):\d+/, "http://$1:3210")
}

export default {
  providers: [
    "jwks" in provider && provider.jwks
      ? { ...provider, jwks: getKeysUrl(provider.jwks) }
      : provider,
  ],
} satisfies AuthConfig
