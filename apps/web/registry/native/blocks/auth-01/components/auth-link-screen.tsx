import * as React from "react"
import { View } from "react-native"

import {
  type AuthFailure,
  type AuthLink,
  type AuthView,
  getAuthLinkInfo,
} from "@/registry/bases/__base__/blocks/auth-01/lib/auth-model"
import {
  AuthFrame,
  AuthHeading,
} from "@/registry/native/blocks/auth-01/components/auth-frame"
import { AuthNewPasswordForm } from "@/registry/native/blocks/auth-01/components/auth-new-password-form"
import { Button } from "@/registry/native/ui/button"
import { Spinner } from "@/registry/native/ui/spinner"
import { Text } from "@/registry/native/ui/text"

/** What an emailed link opens: a new password, or the way in. */
export function AuthLinkScreen({
  link,
  isPending,
  minPasswordLength,
  onOpen,
  onOpenURL,
  onSubmit,
}: {
  link: AuthLink
  isPending: boolean
  minPasswordLength?: number
  /** Leaves the link for another screen. */
  onOpen: (view: AuthView) => void
  onOpenURL: (url: string) => void
  /** Resolves to a refusal to show here, if there is one. */
  onSubmit: (password: string) => Promise<AuthFailure | undefined>
}) {
  const { title, lead } = getAuthLinkInfo(link)
  const { purpose, status } = link
  const isReset = purpose === "reset-password"

  return (
    <AuthFrame onOpenURL={onOpenURL}>
      <AuthHeading
        title={title}
        aside={
          status === "failed" || (status === "ready" && isReset) ? undefined : (
            <Spinner />
          )
        }
      >
        {lead}
      </AuthHeading>
      {status === "ready" && isReset ? (
        <AuthNewPasswordForm
          isPending={isPending}
          minPasswordLength={minPasswordLength}
          onSubmit={onSubmit}
        />
      ) : null}
      {status === "failed" ? (
        <View className="gap-(--density-8)">
          <Button
            className="w-full"
            onPress={() => onOpen(isReset ? "forgot-password" : "sign-up")}
          >
            <Text>{isReset ? "Send a new link" : "Sign up again"}</Text>
          </Button>
          <Button
            variant="outline"
            className="w-full"
            onPress={() => onOpen("sign-in")}
          >
            <Text>Sign in</Text>
          </Button>
        </View>
      ) : null}
    </AuthFrame>
  )
}
