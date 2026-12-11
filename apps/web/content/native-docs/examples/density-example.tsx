
import { Button } from "@/components/ui/button"
import { DensityProvider } from "@/components/ui/density"
import { Input } from "@/components/ui/input"

const DENSITIES = ["compact", "default", "spacious"] as const

function DensityExample() {
  return (
    <ExampleWrapper>
      {DENSITIES.map((density) => (
        <Example key={density} title={density}>
          <DensityProvider density={density}>
            <Button>Control</Button>
            <Input placeholder="Text field" />
          </DensityProvider>
        </Example>
      ))}
    </ExampleWrapper>
  )
}

export { DensityExample }
