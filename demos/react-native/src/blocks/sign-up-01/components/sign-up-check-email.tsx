import * as React from "react"
import { ArrowUpRightIcon } from "@fabricator-ui/icons-react-native"
import { View } from "react-native"

import { useSignUpResend } from "@/registry/bases/__base__/blocks/sign-up-01/hooks/use-sign-up-resend"
import {
  formatCountdown,
  getInbox,
} from "@/registry/bases/__base__/blocks/sign-up-01/lib/sign-up-form-model"
import { Button } from "@/registry/native/ui/button"
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldTitle,
} from "@/registry/native/ui/field"
import { toast } from "@/registry/native/ui/sonner"
import { Spinner } from "@/registry/native/ui/spinner"
import { Text } from "@/registry/native/ui/text"

import { SignUpHeading, TextLink } from "./sign-up-frame"

// Shown after the account exists: the link in the email confirms it, often on
// another device, so this page has a way on of its own.
export function SignUpCheckEmail({
  email,
  onResend,
  onContinue,
  onChangeEmail,
}: {
  email: string
  onResend: () => Promise<void>
  /** Resolves to whether the address is confirmed. */
  onContinue: () => Promise<boolean>
  onChangeEmail: () => void
}) {
  const { secondsLeft, isSending, hasResent, resend } =
    useSignUpResend(onResend)
  const [isChecking, setChecking] = React.useState(false)
  const [isUnconfirmed, setUnconfirmed] = React.useState(false)
  const inbox = getInbox(email)

  const check = async () => {
    setUnconfirmed(false)
    setChecking(true)
    const isConfirmed = await onContinue()
    if (isConfirmed) return
    setChecking(false)
    setUnconfirmed(true)
  }

  const sendAgain = () => {
    setUnconfirmed(false)
    void resend()
  }

  return (
    <>
      <SignUpHeading title="Check your email">
        Open the link we sent you, then continue.
      </SignUpHeading>
      <FieldGroup>
        <Field>
          <View className="flex-row items-center justify-between gap-(--density-8)">
            <FieldTitle>Sent to</FieldTitle>
            {!isSending && secondsLeft === 0 ? (
              <TextLink
                className="text-(length:--type-sm-size)"
                onPress={sendAgain}
              >
                Resend email
              </TextLink>
            ) : (
              <Text variant="sm" tone="muted" tabular>
                {isSending
                  ? "Sending…"
                  : `Resend in ${formatCountdown(secondsLeft)}`}
              </Text>
            )}
          </View>
          <View className="min-h-(--density-36) flex-row items-center justify-between gap-(--density-12) rounded-(--radius-control) bg-hover px-(--density-10) py-(--density-6)">
            <Text className="min-w-0 shrink">{email}</Text>
            <TextLink
              tone="muted"
              className="text-(length:--density-text-12) text-foreground/70"
              onPress={onChangeEmail}
            >
              Change
            </TextLink>
          </View>
          <View className="min-h-(--type-sm-leading)">
            {isUnconfirmed ? (
              <FieldError>Not confirmed yet. Open the link first.</FieldError>
            ) : (
              <FieldDescription accessibilityLiveRegion="polite">
                {hasResent
                  ? "Sent again. Only the newest link works."
                  : "The link works for 24 hours. Check spam too."}
              </FieldDescription>
            )}
          </View>
        </Field>
        <View className="gap-(--density-8)">
          {/* Their inbox is another app; the demo says where it goes. */}
          {inbox ? (
            <Button
              role="link"
              className="w-full"
              onPress={() => toast(`${inbox.name} opens here.`)}
            >
              <Text>Open {inbox.name}</Text>
              <ArrowUpRightIcon />
            </Button>
          ) : null}
          <Button
            variant={inbox ? "outline" : "default"}
            className="w-full"
            disabled={isChecking}
            accessibilityState={{ busy: isChecking }}
            onPress={() => void check()}
          >
            {isChecking ? <Spinner /> : null}
            <Text>{isChecking ? "Checking…" : "Continue"}</Text>
          </Button>
        </View>
      </FieldGroup>
    </>
  )
}
