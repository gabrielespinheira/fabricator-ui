import { type ReactNode, Suspense } from "react"

import { ConvexAuthNextjsServerProvider } from "../lib/auth-server"

/** Convex with a session, around the app. proxy.ts decides who gets in. */
export function AuthRoot({ children }: { children: ReactNode }) {
  return (
    <Suspense>
      <ConvexAuthNextjsServerProvider>
        {children}
      </ConvexAuthNextjsServerProvider>
    </Suspense>
  )
}
