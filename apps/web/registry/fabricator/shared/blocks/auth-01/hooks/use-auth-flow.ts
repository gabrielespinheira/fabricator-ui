"use client"

import * as React from "react"

import {
  type AuthActions,
  type AuthConfirmation,
  type AuthFailure,
  type AuthMethod,
  type AuthProvider,
  type AuthResult,
  type AuthView,
  CODE_VIEWS,
  type CodePurpose,
  getAuthFailure,
  getAuthViewInfo,
  resolveAuthView,
  type SentCode,
  settleAuth,
} from "@/registry/bases/__base__/blocks/auth-01/lib/auth-model"

type Pending = { view: AuthView; method: AuthMethod }

// Moves someone from screen to screen. What they typed comes along: an address
// is entered once, whichever screens it passes through.
export function useAuthFlow({
  requestedView,
  openView,
  actions,
  confirmWith = "code",
  onSignedIn,
}: {
  /** The view asked for, by a link or by the flow itself. */
  requestedView: AuthView
  openView: (view: AuthView) => void
  actions: AuthActions
  confirmWith?: AuthConfirmation
  onSignedIn: () => void
}) {
  const [email, setEmail] = React.useState("")
  const [draft, setDraft] = React.useState<{ name: string; password: string }>()
  const [sent, setSent] = React.useState<SentCode>()
  const [code, setCode] = React.useState<string>()
  const [codeFailure, setCodeFailure] = React.useState<AuthFailure>()
  const [running, setRunning] = React.useState<Pending>()
  const view = resolveAuthView(requestedView, { sent, code })
  const viewRef = React.useRef(view)

  React.useEffect(() => {
    viewRef.current = view
  }, [view])

  const run = async (
    method: AuthMethod,
    action: () => Promise<AuthResult>,
    onSuccess: (result: { needsCode?: boolean; isSignedIn?: boolean }) => void
  ) => {
    const mine = { view, method }
    const release = () =>
      setRunning((current) => (current === mine ? undefined : current))
    setRunning(mine)
    const result = await settleAuth(action)
    // Someone who left the screen meanwhile isn't pulled along.
    if (viewRef.current === view && result.ok) onSuccess(result)
    else release()
    return result
  }

  const advance = (next: AuthView) => {
    setRunning(undefined)
    openView(next)
  }

  const askForCode = (purpose: CodePurpose, address: string) => {
    setSent({ email: address, purpose })
    setCode(undefined)
    setCodeFailure(undefined)
    advance(CODE_VIEWS[purpose])
  }

  // Being signed in stays pending until the app takes the page's place.
  const enter =
    (purpose: CodePurpose, address: string) =>
    ({ needsCode }: { needsCode?: boolean }) => {
      if (needsCode) askForCode(purpose, address)
      else onSignedIn()
    }

  const clearPending = React.useCallback(() => setRunning(undefined), [])
  const address = email.trim()

  return {
    view,
    info: getAuthViewInfo(view, confirmWith),
    email,
    setEmail,
    /** What was sent, when someone comes back to change the address. */
    draft,
    sent,
    codeFailure,
    /** The method under way on this screen; the others wait for it. */
    pending: running?.view === view ? running.method : undefined,
    clearPending,
    signIn: (password: string) =>
      run(
        "email",
        () => actions.signIn({ email: address, password }),
        enter("sign-in", address)
      ),
    signUp: (values: { name: string; password: string }) => {
      setDraft(values)
      return run(
        "email",
        () => actions.signUp({ ...values, email: address }),
        enter("sign-up", address)
      )
    },
    continueWith: (provider: AuthProvider) =>
      run(provider, () => actions.continueWith(provider), onSignedIn),
    startReset: () =>
      run(
        "email",
        () => actions.sendCode({ email: address, purpose: "reset-password" }),
        () => askForCode("reset-password", address)
      ),
    resendCode: ({ email, purpose }: SentCode) =>
      settleAuth(() => actions.sendCode({ email, purpose })),
    verifyCode: ({ email, purpose }: SentCode, value: string) =>
      run(
        "email",
        () => actions.verifyCode({ email, purpose, code: value }),
        () => {
          if (purpose !== "reset-password") {
            onSignedIn()
            return
          }
          setCode(value)
          advance("new-password")
        }
      ),
    /** The new password of someone an emailed link brought here. */
    resetPasswordByLink: async (password: string) => {
      const result = await run(
        "email",
        () => actions.resetPassword({ email: "", code: "", password }),
        onSignedIn
      )
      return result.ok ? undefined : getAuthFailure(result.error)
    },
    /** Resolves to a refusal to show here, if there is one. */
    resetPassword: async (password: string) => {
      if (!sent || !code) return undefined
      const result = await run(
        "email",
        () => actions.resetPassword({ email: sent.email, code, password }),
        ({ isSignedIn }) => {
          if (isSignedIn) {
            onSignedIn()
            return
          }
          setCode(undefined)
          advance("password-updated")
        }
      )
      if (result.ok) return undefined
      const failure = getAuthFailure(result.error)
      if (failure.place !== "code") return failure
      if (viewRef.current !== view) return undefined
      // The code expired while they were choosing.
      setCode(undefined)
      setCodeFailure(failure)
      advance("reset-code")
      return undefined
    },
  }
}
