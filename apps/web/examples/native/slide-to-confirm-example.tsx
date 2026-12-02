import * as React from "react"
import { Example, ExampleWrapper } from "@/examples/native/example"
import { View } from "react-native"

import { Button } from "@/registry/native/ui/button"
import { SlideToConfirm } from "@/registry/native/ui/slide-to-confirm"

function SlideToConfirmExample() {
  const [round, setRound] = React.useState(0)
  return (
    <ExampleWrapper fit>
      <Example title="Slide to pay">
        <View className="w-full gap-3">
          <SlideToConfirm
            key={round}
            confirmingLabel="Paying"
            confirmedLabel="Paid"
            onConfirm={() =>
              new Promise((resolve) => setTimeout(resolve, 1200))
            }
          >
            Slide to pay $240.00
          </SlideToConfirm>
          <Button
            variant="link"
            className="self-center"
            onPress={() => setRound((value) => value + 1)}
          >
            Reset
          </Button>
        </View>
      </Example>
      <Example title="Without a promise">
        <SlideToConfirm confirmedLabel="Call ended">
          Slide to end the call
        </SlideToConfirm>
      </Example>
      <Example title="Disabled">
        <SlideToConfirm disabled>Slide to end the call</SlideToConfirm>
      </Example>
    </ExampleWrapper>
  )
}

export { SlideToConfirmExample }
