import { Button, Scroll, Drag, Surface } from "@fabricator-ui/composite"
import "@fabricator-ui/composite/styles.css"

export function Timeline({ save }: { save: () => void }) {
  return (
    <Surface level={1}>
      <Scroll axis="x" aria-label="Timeline">
        <Drag axis="x" label="Move marker">
          <Surface level={3}>Marker</Surface>
        </Drag>
      </Scroll>
      <Button onPress={save}>Save</Button>
    </Surface>
  )
}
