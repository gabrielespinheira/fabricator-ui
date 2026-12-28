import * as React from "react"
import { ArrowUpRightIcon } from "@fabricator-ui/icons-react-native"
import { View } from "react-native"

import { useAuthResend } from "@/registry/bases/__base__/blocks/auth-01/hooks/use-auth-resend"
import {
  type AuthResult,
  formatCountdown,
  getAuthFailure,
  getInbox,
} from "@/registry/bases/__base__/blocks/auth-01/lib/auth-model"
import { AuthAlert } from "@/registry/native/blocks/auth-01/components/auth-alert"
import { TextLink } from "@/registry/native/blocks/auth-01/components/auth-frame"
import { Button } from "@/registry/native/ui/button"
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldTitle,
} from "@/registry/native/ui/field"
import { Text } from "@/registry/native/ui/text"

// Stands where the code screen does, when the email holds a link. The screen
// that link opens is AuthLinkScreen.
export function AuthLinkSent({
  email,
  onChangeEmail,
  onOpenURL,
  onResend,
}: {
  email: string
  onChangeEmail: () => void
  onOpenURL: (url: string) => void
  onResend: () => Promise<AuthResult>
}) {
  const [error, setError] = React.useState<string>()
  const { secondsLeft, isSending, hasResent, resend } = useAuthResend({
    isReady: false,
    onResend,
  })
  const inbox = getInbox(email)

  const sendAgain = async () => {
    setError(undefined)
    const result = await resend()
    if (!result.ok) setError(getAuthFailure(result.error).message)
  }

  return (
    <FieldGroup>
      <Field>
        <View className="flex-row items-center justify-between gap-(--density-8)">
          <FieldTitle>{hasResent ? "New link sent to" : "Sent to"}</FieldTitle>
          <TextLink
            tone="muted"
            className="text-(length:--type-sm-size)"
            onPress={onChangeEmail}
          >
            Change
          </TextLink>
        </View>
        <View className="min-h-(--density-36) justify-center rounded-(--radius-control) bg-hover px-(--density-10) py-(--density-8)">
          <Text>{email}</Text>
        </View>
        <FieldDescription>
          Open the link on this device. It works only here.
        </FieldDescription>
      </Field>
      {error ? <AuthAlert>{error}</AuthAlert> : null}
      <View className="gap-(--density-8)">
        {inbox ? (
          <Button
            role="link"
            variant="outline"
            className="w-full"
            onPress={() => onOpenURL(inbox.href)}
          >
            <Text>Open {inbox.name}</Text>
            <ArrowUpRightIcon />
          </Button>
        ) : null}
        <Button
          variant="outline"
          className="w-full"
          loading={isSending}
          disabled={isSending || secondsLeft > 0}
          onPress={() => void sendAgain()}
        >
          <Text tabular>
            {secondsLeft > 0
              ? `Resend in ${formatCountdown(secondsLeft)}`
              : "Resend link"}
          </Text>
        </Button>
      </View>
    </FieldGroup>
  )
}
