import * as React from "react"
import { CircleCheckIcon } from "@fabricator-ui/icons-react-native"
import { View } from "react-native"
import { useCSSVariable } from "uniwind"

import {
  CODE_LENGTH,
  getStepPosition,
  type ResetFailure,
  type ResetResult,
  type ResetStep,
} from "@/registry/bases/__base__/blocks/forgot-password-01/lib/forgot-password-model"
import { parseNumber } from "@/registry/native/lib/motion-tokens"
import { Button } from "@/registry/native/ui/button"
import { Field, FieldGroup, FieldTitle } from "@/registry/native/ui/field"
import { Text, TextStyle } from "@/registry/native/ui/text"

import { ForgotPasswordCodeStep } from "./forgot-password-code-step"
import { ForgotPasswordEmailStep } from "./forgot-password-email-step"
import {
  ForgotPasswordAside,
  ForgotPasswordFrame,
  ForgotPasswordHeading,
} from "./forgot-password-frame"
import { ForgotPasswordNewStep } from "./forgot-password-new-step"

const HEADINGS: Record<ResetStep, { title: string; lead: string }> = {
  email: {
    title: "Reset your password",
    lead: `We'll email you a ${CODE_LENGTH}-digit code.`,
  },
  code: {
    title: "Check your email",
    lead: `Enter the ${CODE_LENGTH}-digit code we sent you.`,
  },
  password: {
    title: "Choose a password",
    lead: "Use one you don't use anywhere else.",
  },
  done: {
    title: "Password updated",
    lead: "You're signed out on your other devices.",
  },
}

export function ForgotPasswordFlow({
  onSignIn,
  onSendCode,
  onVerifyCode,
  onResetPassword,
}: {
  onSignIn: () => void
  onSendCode: (email: string) => Promise<ResetResult>
  onVerifyCode: (email: string, code: string) => Promise<ResetResult>
  onResetPassword: (
    email: string,
    code: string,
    password: string
  ) => Promise<ResetResult>
}) {
  const [step, setStep] = React.useState<ResetStep>("email")
  const [email, setEmail] = React.useState("")
  const [code, setCode] = React.useState("")
  const [codeFailure, setCodeFailure] = React.useState<ResetFailure>()
  const doneIconSize = parseNumber(useCSSVariable("--density-24"), 24)
  const position = getStepPosition(step)
  const { title, lead } = HEADINGS[step]

  return (
    <ForgotPasswordFrame
      aside={
        step === "done" ? undefined : (
          <ForgotPasswordAside
            question="Remembered it?"
            link="Sign in"
            onPress={onSignIn}
          />
        )
      }
    >
      <ForgotPasswordHeading
        title={title}
        aside={
          position ? (
            <Text
              variant="sm"
              tone="muted"
              tabular
              accessibilityLabel={`Step ${position.step} of ${position.total}: ${title}`}
              accessibilityLiveRegion="polite"
              className="shrink-0"
            >
              Step {position.step} of {position.total}
            </Text>
          ) : (
            <View className="shrink-0 self-center">
              <TextStyle className="text-success">
                <CircleCheckIcon size={doneIconSize} />
              </TextStyle>
            </View>
          )
        }
      >
        {lead}
      </ForgotPasswordHeading>
      {step === "email" ? (
        <ForgotPasswordEmailStep
          defaultEmail={email}
          onSendCode={onSendCode}
          onSent={(sentTo) => {
            setEmail(sentTo)
            setCodeFailure(undefined)
            setStep("code")
          }}
        />
      ) : null}
      {step === "code" ? (
        <ForgotPasswordCodeStep
          email={email}
          defaultFailure={codeFailure}
          onSendCode={() => onSendCode(email)}
          onVerifyCode={(value) => onVerifyCode(email, value)}
          onVerified={(value) => {
            setCode(value)
            setStep("password")
          }}
          onChangeEmail={() => setStep("email")}
        />
      ) : null}
      {step === "password" ? (
        <ForgotPasswordNewStep
          onSubmit={(password) => onResetPassword(email, code, password)}
          onCodeFailure={(failure) => {
            setCodeFailure(failure)
            setStep("code")
          }}
          onDone={() => setStep("done")}
        />
      ) : null}
      {step === "done" ? (
        <FieldGroup>
          <Field>
            <FieldTitle>Account</FieldTitle>
            <View className="min-h-(--density-36) justify-center rounded-(--radius-control) bg-hover px-(--density-10) py-(--density-8)">
              <Text>{email}</Text>
            </View>
          </Field>
          <Button role="link" className="w-full" onPress={onSignIn}>
            <Text>Sign in</Text>
          </Button>
        </FieldGroup>
      ) : null}
    </ForgotPasswordFrame>
  )
}
