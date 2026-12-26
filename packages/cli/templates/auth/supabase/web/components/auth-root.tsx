"use client"

import type { ReactNode } from "react"

import { AuthGate } from "./auth-gate"

/** The session, around the app. */
export function AuthRoot({ children }: { children: ReactNode }) {
  return <AuthGate>{children}</AuthGate>
}
