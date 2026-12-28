import * as React from "react"
import { AppleIcon, GoogleIcon } from "@fabricator-ui/icons-react-native/brands"
import { View } from "react-native"

import {
  type AuthMethod,
  type AuthProvider,
  type AuthResult,
  getProviderMessage,
  PROVIDER_NAMES,
} from "@/registry/bases/__base__/blocks/auth-01/lib/auth-model"
import { AuthAlert } from "@/registry/native/blocks/auth-01/components/auth-alert"
import { Button } from "@/registry/native/ui/button"
import { Text } from "@/registry/native/ui/text"

const ICONS = { google: GoogleIcon, apple: AppleIcon } as const

type Failure = { provider: AuthProvider; message: string }

export function AuthProviders({
  providers,
  pending,
  lastUsed,
  onSelect,
}: {
  providers: readonly AuthProvider[]
  /** The method under way; the others wait for it. */
  pending?: AuthMethod
  /** Marked, so people come back the way they came last time. */
  lastUsed?: AuthProvider
  onSelect: (provider: AuthProvider) => Promise<AuthResult>
}) {
  const [failure, setFailure] = React.useState<Failure>()

  const select = async (provider: AuthProvider) => {
    setFailure(undefined)
    const result = await onSelect(provider)
    if (result.ok) return
    setFailure({
      provider,
      message: getProviderMessage(provider, result.error),
    })
  }

  if (providers.length === 0) return null

  return (
    <View className="gap-(--density-gap-20)">
      {failure ? <AuthAlert>{failure.message}</AuthAlert> : null}
      <View
        role="group"
        accessibilityLabel="Continue with"
        className="flex-row gap-(--density-8)"
      >
        {providers.map((id) => {
          const Icon = ICONS[id]
          const name = PROVIDER_NAMES[id]
          const isLastUsed = lastUsed === id
          return (
            <View key={id} className="min-w-0 flex-1">
              <Button
                variant="outline"
                accessibilityLabel={isLastUsed ? `${name}, last used` : name}
                loading={pending === id}
                disabled={pending !== undefined}
                onPress={() => void select(id)}
              >
                <Icon color="brand" />
                <Text lines={1}>
                  {providers.length === 1 ? `Continue with ${name}` : name}
                </Text>
              </Button>
              {isLastUsed ? (
                // Set into the edge, so the names stay centred in equal
                // buttons.
                <View
                  pointerEvents="none"
                  className="absolute -top-2 right-(--density-10) bg-surface-0 px-(--density-4) sm:bg-card"
                >
                  <Text
                    tone="muted"
                    className="text-(length:--density-text-12) leading-4"
                  >
                    Last used
                  </Text>
                </View>
              ) : null}
            </View>
          )
        })}
      </View>
      <View className="flex-row items-center gap-(--density-12)">
        <View className="h-px flex-1 bg-border" />
        <Text variant="sm" tone="muted">
          or use your email
        </Text>
        <View className="h-px flex-1 bg-border" />
      </View>
    </View>
  )
}
