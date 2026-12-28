import { router, useLocalSearchParams } from "expo-router"

import { Auth01 } from "../blocks/auth-01/auth-01"
import {
  MIN_PASSWORD_LENGTH,
  useEmailPasswordActions,
  useResetLink,
  useSignUpLink,
} from "../lib/auth"

const openApp = () => router.replace("/")
const closeLink = () => router.replace("/auth")

/** /auth, and what the emailed links open: __SCHEME__://auth?link=sign-up&code=… */
export default function AuthScreen() {
  const { link, code } = useLocalSearchParams<{ link?: string; code?: string }>()
  if (code && link === "sign-up") return <SignUpLink key={code} code={code} />
  if (code && link === "reset-password") {
    return <ResetLink key={code} code={code} />
  }
  return <AuthForms />
}

function AuthForms() {
  return (
    <Auth01
      actions={useEmailPasswordActions()}
      confirmWith="link"
      minPasswordLength={MIN_PASSWORD_LENGTH}
      // Google and Apple show here once convex/auth.ts sets them up.
      providers={[]}
      onSignedIn={openApp}
    />
  )
}

function SignUpLink({ code }: { code: string }) {
  return (
    <Auth01
      actions={useEmailPasswordActions()}
      link={useSignUpLink(code, openApp)}
      onLinkClose={closeLink}
      onSignedIn={openApp}
    />
  )
}

function ResetLink({ code }: { code: string }) {
  const actions = useEmailPasswordActions()
  const { link, resetPassword } = useResetLink(code)
  return (
    <Auth01
      actions={{ ...actions, resetPassword }}
      link={link}
      onLinkClose={closeLink}
      minPasswordLength={MIN_PASSWORD_LENGTH}
      onSignedIn={openApp}
    />
  )
}
