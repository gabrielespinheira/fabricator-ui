import * as React from "react"

import { Button } from "@/components/ui/button"
import { Text } from "@/components/ui/text"

function FabricatorRootExample() {
  const [count, setCount] = React.useState(0)
  return (
    <ExampleWrapper>
      <Example title="Root setup">
        <Text selectable className="font-mono text-sm">
          {
            "<SafeAreaProvider>\n  <FabricatorRoot>\n    <App />\n  </FabricatorRoot>\n</SafeAreaProvider>"
          }
        </Text>
      </Example>
      <Example title="Running inside FabricatorRoot">
        <Text>
          The example app already uses FabricatorRoot for gestures, density,
          safe areas and overlays.
        </Text>
        <Button onPress={() => setCount(count + 1)}>
          Pressed {count} times
        </Button>
      </Example>
    </ExampleWrapper>
  )
}
export { FabricatorRootExample }
