"use client"

// Supabase Auth behind the sign-in pages: who is signed in, and what each form
// calls. https://supabase.com/docs/guides/auth/passwords

import type { AuthError as SupabaseError, Session } from "@supabase/supabase-js"
import { useEffect, useState } from "react"

import type {
  AuthActions,
  AuthError,
  AuthResult,
} from "../blocks/auth-01/lib/auth-model"
import { supabase } from "./backend"

/** Undefined until the stored session is read, null when signed out. */
function useSession() {
  const [session, setSession] = useState<Session | null>()
  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((_event, next) =>
      setSession(next)
    )
    return () => data.subscription.unsubscribe()
  }, [])
  return session
}

export function useSessionStatus() {
  const session = useSession()
  if (session === undefined) return "loading"
  return session ? "signed-in" : "signed-out"
}

/** Undefined while it loads, null when signed out. */
export function useAccount() {
  const session = useSession()
  if (!session) return session
  const { email, user_metadata: metadata } = session.user
  return {
    name: typeof metadata.name === "string" ? metadata.name : undefined,
    email,
  }
}

async function signOut() {
  const { error } = await supabase.auth.signOut()
  if (error) throw error
}

export function useSignOut() {
  return signOut
}

const ERRORS: Record<string, AuthError> = {
  invalid_credentials: "wrong-password",
  user_already_exists: "email-taken",
  email_exists: "email-taken",
  weak_password: "weak-password",
  same_password: "weak-password",
  // Supabase says the same of a wrong code and an old one.
  otp_expired: "invalid-code",
  over_request_rate_limit: "too-many-attempts",
  over_email_send_rate_limit: "too-many-attempts",
}

function toResult(error: SupabaseError | null): AuthResult {
  if (!error) return { ok: true }
  if (error.name === "AuthRetryableFetchError") {
    return { ok: false, error: "network" }
  }
  const known = ERRORS[error.code ?? ""]
  if (!known) console.error(error)
  return { ok: false, error: known ?? "unknown" }
}

async function resendConfirmation(email: string) {
  const { error } = await supabase.auth.resend({ type: "signup", email })
  return toResult(error)
}

/** What the forms call. Each code is six digits, from an email. */
export const authActions: AuthActions = {
  signIn: async (credentials) => {
    const { error } = await supabase.auth.signInWithPassword(credentials)
    if (error?.code !== "email_not_confirmed") return toResult(error)
    const sent = await resendConfirmation(credentials.email)
    // Refused for being too soon means the last code is still in their inbox.
    return sent.ok || sent.error === "too-many-attempts"
      ? { ok: true, needsCode: true }
      : sent
  },
  signUp: async ({ name, email, password }) => {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { name: name.trim() } },
    })
    if (error) return toResult(error)
    // An address that has an account comes back without an identity.
    if (data.user?.identities?.length === 0) {
      return { ok: false, error: "email-taken" }
    }
    return { ok: true, needsCode: !data.session }
  },
  sendCode: async ({ email, purpose }) => {
    if (purpose !== "reset-password") return resendConfirmation(email)
    const { error } = await supabase.auth.resetPasswordForEmail(email)
    return toResult(error)
  },
  verifyCode: async ({ email, code, purpose }) => {
    const { error } = await supabase.auth.verifyOtp({
      email,
      token: code,
      type: purpose === "reset-password" ? "recovery" : "email",
    })
    return toResult(error)
  },
  // The code signed the person in, so this changes their own password.
  resetPassword: async ({ password }) => {
    const { error } = await supabase.auth.updateUser({ password })
    return error ? toResult(error) : { ok: true, isSignedIn: true }
  },
  // Not shown until you add a provider: supabase.auth.signInWithOAuth.
  continueWith: () => Promise.resolve({ ok: false, error: "unknown" }),
}
