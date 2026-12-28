import { ConvexAuthProvider } from "@convex-dev/auth/react"
import type { ReactNode } from "react"

import { authStorage } from "../lib/auth-storage"
import { getConvex } from "../lib/backend"
import { api } from "__BACKEND_API__"
import { AuthGate } from "./auth-gate"

/** Convex with a session, around the app. */
export function AuthRoot({ children }: { children: ReactNode }) {
  return (
    <ConvexAuthProvider
      client={getConvex()}
      storage={authStorage}
      api={{
        refreshSession: api.auth.refreshSession,
        signOut: api.auth.signOut,
        isAuthenticated: api.auth.isAuthenticated,
      }}
    >
      <AuthGate>{children}</AuthGate>
    </ConvexAuthProvider>
  )
}
