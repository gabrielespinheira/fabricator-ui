// The registry's own native block, run as it installs. Pages outside the app
// are named in a toast instead of opening the browser.
import * as React from "react"
import { View } from "react-native"

import { Auth01 } from "@/registry/native/blocks/auth-01"
import { Button } from "@/registry/native/ui/button"
import { toast } from "@/registry/native/ui/sonner"
import { Text } from "@/registry/native/ui/text"

export function Auth01Screen() {
  const [isSignedIn, setSignedIn] = React.useState(false)

  if (isSignedIn) {
    return (
      <View className="flex-1 justify-center gap-(--density-gap-24) bg-surface-0 px-(--density-16)">
        <View className="gap-(--density-4)">
          <Text variant="h1">You&apos;re signed in</Text>
          <Text tone="muted">Your app opens here.</Text>
        </View>
        <Button variant="outline" onPress={() => setSignedIn(false)}>
          <Text>Back to sign in</Text>
        </Button>
      </View>
    )
  }

  return (
    <Auth01
      lastUsed="google"
      onSignedIn={() => setSignedIn(true)}
      onOpenURL={(url) => toast(`${url} opens here.`)}
    />
  )
}
