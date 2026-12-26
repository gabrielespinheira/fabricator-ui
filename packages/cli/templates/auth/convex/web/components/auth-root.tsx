"use client"

import { ConvexAuthProvider } from "@convex-dev/auth/react"
import { type ReactNode, useState } from "react"

import { getConvex } from "../lib/backend"
import { api } from "__BACKEND_API__"
import { AuthGate } from "./auth-gate"

/** Convex with a session, around the app. */
export function AuthRoot({ children }: { children: ReactNode }) {
  const [client] = useState(getConvex)
  return (
    <ConvexAuthProvider
      client={client}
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
