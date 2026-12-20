import * as React from "react"
import { CircleAlertIcon } from "@fabricator-ui/icons-react-native"
import { AppleIcon, GoogleIcon } from "@fabricator-ui/icons-react-native/brands"
import { View } from "react-native"

import {
  getProviderMessage,
  PROVIDER_NAMES,
  type ProviderResult,
  type SignInMethod,
  type SignInProvider,
} from "@/registry/bases/__base__/blocks/sign-in-01/lib/sign-in-form-model"
import { Alert, AlertDescription } from "@/registry/native/ui/alert"
import { Button } from "@/registry/native/ui/button"
import { Spinner } from "@/registry/native/ui/spinner"
import { Text } from "@/registry/native/ui/text"

const providers = [
  { id: "google", Icon: GoogleIcon },
  { id: "apple", Icon: AppleIcon },
] as const

type Failure = { provider: SignInProvider; message: string }

export function SignInProviders({
  pending,
  lastUsed,
  onSelect,
}: {
  /** The method under way; the others wait for it. */
  pending?: SignInMethod
  /** Marked, so people come back the way they came last time. */
  lastUsed?: SignInMethod
  onSelect: (provider: SignInProvider) => Promise<ProviderResult>
}) {
  const [failure, setFailure] = React.useState<Failure>()

  const select = async (provider: SignInProvider) => {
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
            <Text lines={1} className={pending === id ? "shrink" : "shrink-0"}>
              {pending === id
                ? `Opening ${PROVIDER_NAMES[id]}…`
                : PROVIDER_NAMES[id]}
            </Text>
            {/* Wraps under itself where the column is narrow, as on the website. */}
            {lastUsed === id && pending !== id ? (
              <Text
                variant="sm"
                tone="muted"
                weight="regular"
                lines={2}
                className="shrink text-center leading-tight"
              >
                Last used
              </Text>
            ) : null}
          </Button>
        ))}
      </View>
    </View>
  )
}
