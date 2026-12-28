"use client"

import { type ReactNode, useEffect, useRef, useSyncExternalStore } from "react"

import { useSessionStatus } from "../lib/auth"

const subscribe = () => () => {}
const isAuthPage = () => /^\/auth\/?$/.test(window.location.pathname)

/**
 * Signed out opens /auth, and nothing renders until that is known. It keeps
 * people out of pages, not out of data: check who is asking where the data is
 * read, in __DATA_RULES__.
 */
export function AuthGate({ children }: { children: ReactNode }) {
  const status = useSessionStatus()
  const isAuth = useSyncExternalStore(subscribe, isAuthPage, () => false)
  const hasArrived = useRef(false)

  useEffect(() => {
    if (status === "loading") return
    const isArrival = !hasArrived.current
    hasArrived.current = true
    if (status === "signed-out") {
      if (!isAuthPage()) window.location.replace("/auth")
      return
    }
    // Already in. An emailed link has a query of its own, and finishes first.
    if (isArrival && isAuthPage() && !window.location.search) {
      window.location.replace("/")
    }
  }, [status])

  return isAuth || status === "signed-in" ? children : null
}
