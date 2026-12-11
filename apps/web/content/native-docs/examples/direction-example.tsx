
import { DirectionProvider, useDirection } from "@/components/ui/direction"
import { Text } from "@/components/ui/text"

function CurrentDirection() {
  const direction = useDirection()
  return <Text>This screen reads {direction}.</Text>
}

function DirectionExample() {
  return (
    <ExampleWrapper>
      <Example title="Left to right, always">
        <DirectionProvider direction="rtl">
          <CurrentDirection />
        </DirectionProvider>
      </Example>
    </ExampleWrapper>
  )
}

export { DirectionExample }
