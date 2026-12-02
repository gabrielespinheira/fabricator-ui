import * as React from "react"
import { Example, ExampleWrapper } from "@/examples/native/example"
import { SendIcon, TrashIcon } from "@fabricator-ui/icons-react-native"
import { View } from "react-native"

import { HoldButton } from "@/registry/native/ui/hold-button"
import { Text } from "@/registry/native/ui/text"

function HoldButtonExample() {
  const [deleted, setDeleted] = React.useState(0)
  return (
    <ExampleWrapper>
      <Example title="Hold to delete">
        <View className="items-start gap-3">
          <HoldButton
            variant="destructive"
            onHoldComplete={() => setDeleted((count) => count + 1)}
          >
            <TrashIcon />
            Delete project
          </HoldButton>
          <Text className="text-sm text-muted-foreground">
            {deleted === 0 ? "Press and hold to delete" : "Project deleted"}
          </Text>
        </View>
      </Example>
      <Example title="Variants">
        <View className="flex-row flex-wrap items-center gap-3">
          <HoldButton>
            <SendIcon />
            Publish release
          </HoldButton>
          <HoldButton variant="destructive">Remove member</HoldButton>
        </View>
      </Example>
      <Example title="Sizes and durations">
        <View className="flex-row flex-wrap items-center gap-3">
          <HoldButton size="sm" duration={800}>
            Archive
          </HoldButton>
          <HoldButton size="lg" duration={2000}>
            Transfer ownership
          </HoldButton>
        </View>
      </Example>
      <Example title="Disabled">
        <View className="flex-row">
          <HoldButton disabled>Delete workspace</HoldButton>
        </View>
      </Example>
    </ExampleWrapper>
  )
}

export { HoldButtonExample }
