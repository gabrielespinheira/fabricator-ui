// Sign up. Someone who wants to try Acme gets an account with three answers or
// one button, then confirms the address from their inbox. The links go to the
// demo's other screen blocks, as the website's go to their pages. The answers
// and the waits are the website's sample.
import * as React from "react"
import { View } from "react-native"

import {
  type ProviderResult,
  type SignUpMethod,
  type SignUpProvider,
  type SignUpResult,
  type SignUpValues,
} from "@/registry/bases/__base__/blocks/sign-up-01/lib/sign-up-form-model"
import { toast } from "@/registry/native/ui/sonner"
import { Text } from "@/registry/native/ui/text"

import type { BlockScreenProps } from "../block-screens"
import { SignUpCheckEmail } from "./components/sign-up-check-email"
import { SignUpForm } from "./components/sign-up-form"
import {
  SignUpAside,
  SignUpFrame,
  SignUpHeading,
  TextLink,
} from "./components/sign-up-frame"
import { SignUpProviders } from "./components/sign-up-providers"

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

// To see each answer, use taken@acme.com or offline@acme.com.
async function signUpWithEmail({ email }: SignUpValues): Promise<SignUpResult> {
  await wait(900)
  if (email === "taken@acme.com") return { ok: false, error: "email-taken" }
  if (email === "offline@acme.com") return { ok: false, error: "network" }
  return { ok: true }
}

// Apple is the window someone closes.
async function signUpWithProvider(
  provider: SignUpProvider
): Promise<ProviderResult> {
  await wait(1600)
  return provider === "apple" ? { ok: false, error: "cancelled" } : { ok: true }
}

async function sendVerification() {
  await wait(700)
}

// The link is never opened here, so the address is never confirmed.
async function checkVerification() {
  await wait(700)
  return false
}

const showTerms = () => toast("Acme's terms open here.")
const showPrivacy = () => toast("Acme's privacy policy opens here.")

export function SignUp01Screen({ onOpenBlock }: BlockScreenProps) {
  const [pending, setPending] = React.useState<SignUpMethod>()
  const [submitted, setSubmitted] = React.useState<SignUpValues>()
  const [isSent, setSent] = React.useState(false)
  const openSignIn = () => onOpenBlock?.("sign-in-01")

  const submit = async (values: SignUpValues) => {
    setPending("email")
    const result = await signUpWithEmail(values)
    setPending(undefined)
    if (result.ok) {
      setSubmitted(values)
      setSent(true)
    }
    return result
  }

  // A success stays pending until the provider's page opens, as on the
  // website; Restart block starts over.
  const selectProvider = async (provider: SignUpProvider) => {
    setPending(provider)
    const result = await signUpWithProvider(provider)
    if (!result.ok) setPending(undefined)
    return result
  }

  const aside = (
    <SignUpAside
      question="Already have an account?"
      link="Sign in"
      onPress={openSignIn}
    />
  )

  if (isSent && submitted) {
    return (
      <SignUpFrame aside={aside}>
        <SignUpCheckEmail
          email={submitted.email}
          onResend={sendVerification}
          onContinue={checkVerification}
          onChangeEmail={() => setSent(false)}
        />
      </SignUpFrame>
    )
  }

  return (
    <SignUpFrame aside={aside}>
      <SignUpHeading title="Create your Acme account">
        Free for 14 days. No card needed.
      </SignUpHeading>
      <SignUpForm
        defaultValues={submitted}
        pending={pending}
        onSignIn={openSignIn}
        onSubmit={submit}
      />
      <SignUpProviders pending={pending} onSelect={selectProvider} />
      <View className="flex-row flex-wrap items-baseline">
        <Text variant="sm" tone="muted">
          By continuing you agree to the{" "}
        </Text>
        <TextLink
          tone="muted"
          className="text-(length:--type-sm-size) leading-(--type-sm-leading) underline"
          onPress={showTerms}
        >
          Terms
        </TextLink>
        <Text variant="sm" tone="muted">
          {" and "}
        </Text>
        <TextLink
          tone="muted"
          className="text-(length:--type-sm-size) leading-(--type-sm-leading) underline"
          onPress={showPrivacy}
        >
          Privacy Policy
        </TextLink>
        <Text variant="sm" tone="muted">
          .
        </Text>
      </View>
    </SignUpFrame>
  )
}
