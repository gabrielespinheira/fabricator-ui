import { router, useGlobalSearchParams, usePathname } from "expo-router"
import { type ReactNode, useEffect } from "react"
import { View } from "react-native"

import { Spinner } from "__UI__/spinner"
import { useSessionStatus } from "../lib/auth"

/**
 * Signed out opens /auth, and signing in opens the app. The navigator stays
 * mounted under the cover, since Expo Router needs it to navigate. It keeps
 * people out of screens, not out of data: check who is asking where the data is
 * read, in __DATA_RULES__.
 */
export function AuthGate({ children }: { children: ReactNode }) {
  const status = useSessionStatus()
  const isAuth = usePathname() === "/auth"
  const { link } = useGlobalSearchParams<{ link?: string }>()
  const isWaiting =
    status === "loading" || (status === "signed-out" && !isAuth)

  useEffect(() => {
    if (status === "signed-out" && !isAuth) router.replace("/auth")
  }, [status, isAuth])

  return (
    <View className="flex-1">
      {children}
      {isWaiting && !link && (
        <View className="absolute inset-0 items-center justify-center bg-background">
          <Spinner />
        </View>
      )}
    </View>
  )
}
