import { router } from "expo-router"

import { Auth01 } from "../blocks/auth-01/auth-01"
import { authActions } from "../lib/auth"

/** /auth: sign in, sign up, and the codes that confirm an address. */
export default function AuthScreen() {
  return (
    <Auth01
      actions={authActions}
      // Google and Apple show here once Supabase has their keys.
      providers={[]}
      onSignedIn={() => router.replace("/")}
    />
  )
}
