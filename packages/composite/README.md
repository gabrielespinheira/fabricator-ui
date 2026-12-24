# Fabricator UI Composite

Seven primitives and ten traits for custom interfaces, on React 19 for the web. This package is a short name for `@fabricator-ui/react/composite`. Both paths share one copy of the code, the styles and the React contexts, so you can mix them.

```sh
bun add @fabricator-ui/composite @fabricator-ui/react
```

Import the parts you use by name. Each one brings its own styles, with or without Tailwind. This timeline lets you drag a marker, move it with the arrow keys or reset its position.

```tsx
"use client"

import { useState } from "react"
import { Button, Drag, Scroll, Surface } from "@fabricator-ui/composite"

export function Timeline() {
  const [marker, setMarker] = useState({ x: 0, y: 0 })
  return (
    <Surface level={1} gap={3} padding={4}>
      <Scroll axis="x" aria-label="Timeline">
        <Surface style={{ minWidth: 640 }} padding={2}>
          <Drag
            axis="x"
            label="Move marker"
            value={marker}
            onValueChange={setMarker}
          >
            <Surface level={3} padding={2}>
              Marker
            </Surface>
          </Drag>
        </Surface>
      </Scroll>
      <Button onPress={() => setMarker({ x: 0, y: 0 })}>Reset marker</Button>
    </Surface>
  )
}
```

**Primitives** are Surface, Group, Text, Icon, Image, Button and Input.

**Traits** are Float, Motion, Drag, Drop, Sort, Scroll, Fade, Resize, Swipe and ContextMenu. `Menu` opens ContextMenu actions from a button.

Wrap the app in `FabricatorRoot` from `@fabricator-ui/react` for your theme, and in `CompositeProvider` to route links through your framework's link component and to translate built-in labels and announcements.

See the [docs](https://fabricator.sharphaw.com/composite/docs) for every prop and a live example of each part.
