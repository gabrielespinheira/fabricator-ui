"use client"

// Convex Auth behind the sign-in pages: who is signed in, and what each form
// calls. The functions are in __CONVEX_DIR__/auth.ts.

import {
  useCompletePasswordRecovery,
  useCompleteSignUpWithEmailPassword,
  useSignInWithEmailPassword,
  useSignUpWithEmailPassword,
  useStartPasswordRecovery,
} from "@convex-dev/auth/methods/email-password/react"
import { useAuthActions } from "@convex-dev/auth/react"
import { useConvexAuth, useMutation, useQuery } from "convex/react"
import { useEffect, useRef } from "react"

import type {
  AuthActions,
  AuthError,
  AuthLink,
  AuthLinkError,
  AuthResult,
} from "../blocks/auth-01/lib/auth-model"
import { api } from "__BACKEND_API__"
import { authStorage } from "./auth-storage"

/** Convex Auth takes no shorter password. */
export const MIN_PASSWORD_LENGTH = 10

export function useSessionStatus() {
  const { isLoading, isAuthenticated } = useConvexAuth()
  if (isLoading) return "loading"
  return isAuthenticated ? "signed-in" : "signed-out"
}

/** Undefined while it loads, null when signed out. */
export function useAccount() {
  return useQuery(api.account.current, {})
}

export function useSignOut() {
  return useAuthActions().signOut
}

const ERRORS: Record<string, AuthError> = {
  USER_NOT_FOUND: "unknown-email",
  EMAIL_NOT_FOUND: "unknown-email",
  INVALID_CREDENTIALS: "wrong-password",
  EMAIL_TAKEN: "email-taken",
  RATE_LIMITED: "too-many-attempts",
  PASSWORD_TOO_SHORT: "weak-password",
  PASSWORD_TOO_LONG: "weak-password",
  PASSWORD_TOO_COMMON: "weak-password",
  PASSWORD_HAS_SURROUNDING_WHITESPACE: "weak-password",
}

function refuse(userError: { error: string; cause?: unknown }): AuthResult {
  if (userError.error === "OTHER_ERROR") console.error(userError.cause)
  return { ok: false, error: ERRORS[userError.error] ?? "unknown" }
}

const NOT_USED = (): Promise<AuthResult> =>
  Promise.resolve({ ok: false, error: "unknown" })

// Convex Auth keeps the address and the password; the name waits here until
// the link confirms the account it belongs to.
const NAME_KEY = "auth-sign-up-name"

/** The forms' actions. Convex Auth emails links, so there is no code to check. */
export function useEmailPasswordActions(): AuthActions {
  const { signIn } = useSignInWithEmailPassword(api.auth)
  const { signUp } = useSignUpWithEmailPassword(api.auth)
  const { startPasswordRecovery } = useStartPasswordRecovery(api.auth)
  // To send the confirmation again, sign up again.
  const lastSignUp = useRef({ email: "", password: "" })

  const startSignUp = async (credentials: {
    email: string
    password: string
  }): Promise<AuthResult> => {
    lastSignUp.current = credentials
    const result = await signUp(credentials)
    return result.success
      ? { ok: true, needsCode: true }
      : refuse(result.userError)
  }

  return {
    signIn: async (credentials) => {
      const result = await signIn(credentials)
      return result.status === "complete"
        ? { ok: true }
        : refuse(result.userError)
    },
    signUp: async ({ name, ...credentials }) => {
      await authStorage.setItem(NAME_KEY, name)
      return startSignUp(credentials)
    },
    sendCode: async ({ email, purpose }) => {
      if (purpose !== "reset-password") return startSignUp(lastSignUp.current)
      const result = await startPasswordRecovery({ email })
      return result.success ? { ok: true } : refuse(result.userError)
    },
    continueWith: NOT_USED,
    verifyCode: NOT_USED,
    resetPassword: NOT_USED,
  }
}

const LINK_ERRORS: Record<string, AuthLinkError> = {
  MISSING_SECRET: "wrong-device",
  INVALID_CHALLENGE: "expired-link",
  INCORRECT_CODE: "expired-link",
  EMAIL_TAKEN: "email-taken",
}

function toLinkError(userError: { error: string }): AuthLinkError {
  return LINK_ERRORS[userError.error] ?? "unknown"
}

/** Confirms the address as the link opens, then signs the person in. */
export function useSignUpLink(code: string, onSignedIn: () => void): AuthLink {
  const state = useCompleteSignUpWithEmailPassword(api.auth, {
    emailCode: code,
  })
  const { isAuthenticated } = useConvexAuth()
  const setName = useMutation(api.account.setName)
  const hasFinished = useRef(false)
  const isIn = state.status === "complete" && isAuthenticated

  useEffect(() => {
    if (!isIn || hasFinished.current) return
    hasFinished.current = true
    const saveName = async () => {
      const name = await authStorage.getItem(NAME_KEY)
      if (!name) return
      await setName({ name })
      await authStorage.removeItem(NAME_KEY)
    }
    void saveName().catch(console.error).finally(onSignedIn)
  }, [isIn, onSignedIn, setName])

  return {
    purpose: "sign-up",
    status:
      state.status === "error"
        ? "failed"
        : state.status === "complete"
          ? "ready"
          : "checking",
    ...(state.status === "error" && { error: toLinkError(state.userError) }),
  }
}

/** Checks a reset link, and takes the new password. */
export function useResetLink(code: string) {
  const state = useCompletePasswordRecovery(api.auth, { emailCode: code })
  const link: AuthLink = {
    purpose: "reset-password",
    status:
      state.status === "error"
        ? "failed"
        : state.status === "loading"
          ? "checking"
          : "ready",
    ...(state.status === "error" && { error: toLinkError(state.userError) }),
  }
  const resetPassword: AuthActions["resetPassword"] = async ({ password }) => {
    if (state.status !== "ready") return { ok: false, error: "unknown" }
    const result = await state.completePasswordRecovery({
      newPassword: password,
    })
    return result.status === "complete"
      ? { ok: true, isSignedIn: true }
      : refuse(result.userError)
  }
  return { link, resetPassword }
}
