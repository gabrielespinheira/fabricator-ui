// Composite: seven Primitives draw a product's surfaces and controls, and ten
// Traits give them a behaviour. Each has a file of its own, so an app loads
// the ones it imports. COMPOSITE.md is the guide.
export {
  type CompositeMessages,
  CompositeProvider,
} from "@/registry/bases/__base__/lib/composite-context"

export { Button } from "@/registry/bases/__base__/lib/composite-button"
export { Group } from "@/registry/bases/__base__/lib/composite-group"
export { Icon } from "@/registry/bases/__base__/lib/composite-icon"
export { Image } from "@/registry/bases/__base__/lib/composite-image"
export { Input } from "@/registry/bases/__base__/lib/composite-input"
export { Surface } from "@/registry/bases/__base__/lib/composite-surface"
export { Text } from "@/registry/bases/__base__/lib/composite-text"

export { ContextMenu } from "@/registry/bases/__base__/lib/composite-context-menu"
export { Drag } from "@/registry/bases/__base__/lib/composite-drag"
export { Drop } from "@/registry/bases/__base__/lib/composite-drop"
export { Fade } from "@/registry/bases/__base__/lib/composite-fade"
export { Float } from "@/registry/bases/__base__/lib/composite-float"
export {
  Menu,
  type MenuAction,
} from "@/registry/bases/__base__/lib/composite-menu"
export { Motion } from "@/registry/bases/__base__/lib/composite-motion"
export { Resize } from "@/registry/bases/__base__/lib/composite-resize"
export { Scroll } from "@/registry/bases/__base__/lib/composite-scroll"
export { Sort } from "@/registry/bases/__base__/lib/composite-sort"
export { Swipe } from "@/registry/bases/__base__/lib/composite-swipe"
