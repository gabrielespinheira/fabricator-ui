import * as React from "react"
import { CircleAlertIcon } from "@fabricator-ui/icons-react-native"
import { AppleIcon, GoogleIcon } from "@fabricator-ui/icons-react-native/brands"
import { View } from "react-native"

import {
  getProviderMessage,
  PROVIDER_NAMES,
  type ProviderResult,
  type SignUpMethod,
  type SignUpProvider,
} from "@/registry/bases/__base__/blocks/sign-up-01/lib/sign-up-form-model"
import { Alert, AlertDescription } from "@/registry/native/ui/alert"
import { Button } from "@/registry/native/ui/button"
import { Spinner } from "@/registry/native/ui/spinner"
import { Text } from "@/registry/native/ui/text"

const providers = [
  { id: "google", Icon: GoogleIcon },
  { id: "apple", Icon: AppleIcon },
] as const

type Failure = { provider: SignUpProvider; message: string }

export function SignUpProviders({
  pending,
  onSelect,
}: {
  /** The method under way; the others wait for it. */
  pending?: SignUpMethod
  onSelect: (provider: SignUpProvider) => Promise<ProviderResult>
}) {
  const [failure, setFailure] = React.useState<Failure>()

  const select = async (provider: SignUpProvider) => {
    setFailure(undefined)
    const result = await onSelect(provider)
    if (result.ok) return
    setFailure({
      provider,
      message: getProviderMessage(provider, result.error),
    })
  }

  return (
    <View className="gap-(--density-12)">
      <Text variant="sm" tone="muted">
        Or continue with
      </Text>
      {failure ? (
        <Alert variant="error">
          <CircleAlertIcon />
          <AlertDescription>{failure.message}</AlertDescription>
        </Alert>
      ) : null}
      <View
        role="group"
        accessibilityLabel="Or continue with"
        className="flex-row gap-(--density-8)"
      >
        {providers.map(({ id, Icon }) => (
          <Button
            key={id}
            variant="outline"
            className="min-w-0 flex-1"
            disabled={pending !== undefined}
            accessibilityState={{ busy: pending === id }}
            onPress={() => void select(id)}
          >
            {pending === id ? <Spinner /> : <Icon color="brand" />}
            <Text lines={1} className="shrink">
              {pending === id
                ? `Opening ${PROVIDER_NAMES[id]}…`
                : PROVIDER_NAMES[id]}
            </Text>
          </Button>
        ))}
      </View>
    </View>
  )
}
