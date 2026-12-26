"use client"

import * as React from "react"

import { AuthFlow } from "@/registry/bases/__base__/blocks/auth-01/components/auth-flow"
import {
  AuthFrame,
  AuthHeading,
} from "@/registry/bases/__base__/blocks/auth-01/components/auth-frame"
import { sampleAuthActions } from "@/registry/bases/__base__/blocks/auth-01/lib/auth-sample"
import { Button } from "@/registry/bases/__base__/ui/button"

// Every way into the app on one page: sign in, sign up, a forgotten password,
// and the code that confirms an address. Link straight to a screen with
// /auth#sign-up or /auth#forgot-password.
//
// To make it yours: pass your auth library's calls as `actions` in place of
// lib/auth-sample, and open your app in `onSignedIn`.
export default function AuthPage() {
  const [isSignedIn, setSignedIn] = React.useState(false)

  if (isSignedIn) return <SignedInPreview onBack={() => setSignedIn(false)} />

  return (
    <AuthFlow
      actions={sampleAuthActions}
      // Set a cookie when someone signs in and read it here, so the mark is in
      // the first paint.
      lastUsed="google"
      // Your app opens here, e.g. router.push("/").
      onSignedIn={() => setSignedIn(true)}
    />
  )
}

// Stands where your app opens. Delete it with the state above.
function SignedInPreview({ onBack }: { onBack: () => void }) {
  const headingRef = React.useRef<HTMLHeadingElement>(null)

  React.useEffect(() => headingRef.current?.focus(), [])

  return (
    <AuthFrame>
      <AuthHeading headingRef={headingRef} title="You're signed in">
        Your app opens here.
      </AuthHeading>
      <Button variant="outline" onClick={onBack}>
        Back to sign in
      </Button>
    </AuthFrame>
  )
}
