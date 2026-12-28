"use client"

import * as React from "react"

import {
  type AuthView,
  parseAuthView,
} from "@/registry/bases/__base__/blocks/auth-01/lib/auth-model"

// The view lives in the hash: /auth#sign-up can be linked, Back returns to the
// screen before, and no router is needed.

function subscribeToHash(onChange: () => void) {
  window.addEventListener("hashchange", onChange)
  return () => window.removeEventListener("hashchange", onChange)
}

export function useAuthView() {
  const view = React.useSyncExternalStore<AuthView>(
    subscribeToHash,
    () => parseAuthView(window.location.hash.slice(1)),
    () => "sign-in"
  )
  const openView = (next: AuthView) => {
    window.location.hash = next
  }
  return [view, openView] as const
}
