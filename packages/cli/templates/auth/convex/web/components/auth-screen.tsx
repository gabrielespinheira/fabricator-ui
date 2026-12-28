"use client"

import { useSyncExternalStore } from "react"

import { AuthFlow } from "../blocks/auth-01/components/auth-flow"
import {
  MIN_PASSWORD_LENGTH,
  useEmailPasswordActions,
  useResetLink,
  useSignUpLink,
} from "../lib/auth"

const openApp = () => window.location.assign("/")

const subscribe = () => () => {}
let search: string | undefined
// Kept from the first read: every way out of a link loads the page again.
const getSearch = () => (search ??= window.location.search)

/** /auth, and what the emailed links open: /auth?link=sign-up&code=… */
export default function AuthScreen() {
  const query = useSyncExternalStore(subscribe, getSearch, () => null)
  if (query === null) return null
  const params = new URLSearchParams(query)
  const code = params.get("code")
  const link = params.get("link")
  if (code && link === "sign-up") return <SignUpLink code={code} />
  if (code && link === "reset-password") return <ResetLink code={code} />
  return <AuthForms />
}

function AuthForms() {
  return (
    <AuthFlow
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
  const actions = useEmailPasswordActions()
  return (
    <AuthFlow
      actions={actions}
      link={__SIGN_UP_LINK__}
      onSignedIn={openApp}
    />
  )
}

function ResetLink({ code }: { code: string }) {
  const actions = useEmailPasswordActions()
  const { link, resetPassword } = useResetLink(code)
  return (
    <AuthFlow
      actions={{ ...actions, resetPassword }}
      link={__RESET_LINK__}
      minPasswordLength={MIN_PASSWORD_LENGTH}
      onSignedIn={openApp}
    />
  )
}
