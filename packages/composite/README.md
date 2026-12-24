# Fabricator UI Composite

Compose custom interfaces from seven primitives and ten traits. The package targets React 19 and React DOM 19 on the web.

```sh
bun add @fabricator-ui/composite
```

Import the compiled stylesheet once in your app entry or root layout.

```ts
import "@fabricator-ui/composite/styles.css"
```

Import the parts you use by name. This timeline lets you drag a marker, move it with the arrow keys or reset its position.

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
          <Drag axis="x" label="Move marker" value={marker} onMove={setMarker}>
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

**Primitives** include Surface, Group, Text, Icon, Image, Button and Input.

**Traits** include Float, Motion, Drag, Drop, Sort, Scroll, Fade, Resize, Swipe and ContextMenu. `Menu` opens ContextMenu actions from a button.

Wrap your app in `CompositeProvider` to route links through your framework's link component and to translate built-in labels and screen reader announcements.

```tsx
import Link from "next/link"
import { CompositeProvider } from "@fabricator-ui/composite"

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <CompositeProvider link={Link} messages={{ loading: "A carregar" }}>
      {children}
    </CompositeProvider>
  )
}
```

Use the `.dark` class on the document root for dark mode. Override the CSS variables in your own stylesheet. Composite ships its own compiled styles and works independently of `@fabricator-ui/react`. If you use both Button components in one file, alias the primitive with `import { Button as CompositeButton } from "@fabricator-ui/composite"`.

See the [Composite docs](https://fabricator.sharphaw.com/composite/docs) for the full API, examples and the editable source option.
