import { useState } from "react"
import { View } from "react-native"

import { Button } from "__UI__/button"
import { Text } from "__UI__/text"
import { useAccount, useSignOut } from "../lib/auth"

/** Who is signed in, and the way out. The gate opens /auth after it. */
export function AccountStatus() {
  const account = useAccount()
  const signOut = useSignOut()
  const [isLeaving, setLeaving] = useState(false)

  if (!account) return null
  return (
    <View className="items-center gap-2">
      <Text className="text-muted-foreground">
        {`Signed in as ${account.name || account.email}`}
      </Text>
      <Button
        variant="outline"
        size="sm"
        loading={isLeaving}
        onPress={async () => {
          setLeaving(true)
          try {
            await signOut()
          } catch (error) {
            console.error(error)
            setLeaving(false)
          }
        }}
      >
        <Text>Sign out</Text>
      </Button>
    </View>
  )
}
