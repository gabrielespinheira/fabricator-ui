// Sign in. Someone who works in Acme every day gets back to work: the way they
// came last time is marked, and nothing moves when an answer is wrong. The
// links go to the demo's other screen blocks, as the website's go to their
// pages. The answers and the waits are the website's sample.
import * as React from "react"

import {
  type ProviderResult,
  type SignInMethod,
  type SignInProvider,
  type SignInResult,
  type SignInValues,
} from "@/registry/bases/__base__/blocks/sign-in-01/lib/sign-in-form-model"
import { Button } from "@/registry/native/ui/button"

import type { BlockScreenProps } from "../block-screens"
import { SignInForm } from "./components/sign-in-form"
import {
  SignInAside,
  SignInFrame,
  SignInHeading,
} from "./components/sign-in-frame"
import { SignInProviders } from "./components/sign-in-providers"

const LAST_USED: SignInMethod = "google"

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

// To see each answer, use unknown@, limited@ or offline@acme.com, or a
// password under 8 characters.
async function signInWithEmail({
  email,
  password,
}: SignInValues): Promise<SignInResult> {
  await wait(900)
  if (email === "unknown@acme.com") return { ok: false, error: "unknown-email" }
  if (email === "offline@acme.com") return { ok: false, error: "network" }
  if (email === "limited@acme.com") {
    return { ok: false, error: "too-many-attempts" }
  }
  return password.length < 8
    ? { ok: false, error: "wrong-password" }
    : { ok: true }
}

// Apple is the window someone closes.
async function signInWithProvider(
  provider: SignInProvider
): Promise<ProviderResult> {
  await wait(1600)
  return provider === "apple" ? { ok: false, error: "cancelled" } : { ok: true }
}

export function SignIn01Screen({ onOpenBlock }: BlockScreenProps) {
  const [pending, setPending] = React.useState<SignInMethod>()
  const [isSignedIn, setSignedIn] = React.useState(false)
  const openSignUp = () => onOpenBlock?.("sign-up-01")
  const openForgotPassword = () => onOpenBlock?.("forgot-password-01")

  const run = async <Result extends { ok: boolean }>(
    method: SignInMethod,
    signIn: () => Promise<Result>
  ) => {
    setPending(method)
    const result = await signIn()
    setPending(undefined)
    if (result.ok) setSignedIn(true)
    return result
  }

  const aside = (
    <SignInAside
      question="New to Acme?"
      link="Create an account"
      onPress={openSignUp}
    />
  )

  if (isSignedIn) {
    return (
      <SignInFrame aside={aside}>
        <SignInHeading title="Sign-in complete">
          Your app opens here after successful sign-in.
        </SignInHeading>
        <Button variant="outline" onPress={() => setSignedIn(false)}>
          Back to sign in
        </Button>
      </SignInFrame>
    )
  }

  return (
    <SignInFrame aside={aside}>
      <SignInHeading title="Sign in to Acme">
        Welcome back. Use your work account.
      </SignInHeading>
      <SignInForm
        pending={pending}
        onForgotPassword={openForgotPassword}
        onSignUp={openSignUp}
        onSubmit={(values) => run("email", () => signInWithEmail(values))}
      />
      <SignInProviders
        pending={pending}
        lastUsed={LAST_USED}
        onSelect={(provider) =>
          run(provider, () => signInWithProvider(provider))
        }
      />
    </SignInFrame>
  )
}
