"use client"

import { AuthFlow } from "../blocks/auth-01/components/auth-flow"
import { authActions } from "../lib/auth"

/** /auth: sign in, sign up, and the codes that confirm an address. */
export default function AuthScreen() {
  return (
    <AuthFlow
      actions={authActions}
      // Google and Apple show here once Supabase has their keys.
      providers={[]}
      onSignedIn={() => window.location.assign("/")}
    />
  )
}
