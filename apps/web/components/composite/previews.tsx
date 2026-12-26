"use client"
import dynamic from "next/dynamic"

import type { CompositeId, LessonValues } from "@/lib/composite"
import type { DrawerStep } from "@/lib/composite-lessons"
function Loading() {
  return (
    <span role="status" className="text-sm text-foreground">
      Loading preview…
    </span>
  )
}
export const demos: Record<CompositeId, React.ComponentType<LessonValues>> = {
  surface: dynamic(
    () =>
      import("@/examples/base/composite-surface").then(
        (module) => module.CompositeSurface
      ),
    { loading: Loading }
  ),
  group: dynamic(
    () =>
      import("@/examples/base/composite-group").then(
        (module) => module.CompositeGroup
      ),
    { loading: Loading }
  ),
  text: dynamic(
    () =>
      import("@/examples/base/composite-text").then(
        (module) => module.CompositeText
      ),
    { loading: Loading }
  ),
  icon: dynamic(
    () =>
      import("@/examples/base/composite-icon").then(
        (module) => module.CompositeIcon
      ),
    { loading: Loading }
  ),
  image: dynamic(
    () =>
      import("@/examples/base/composite-image").then(
        (module) => module.CompositeImage
      ),
    { loading: Loading }
  ),
  button: dynamic(
    () =>
      import("@/examples/base/composite-button").then(
        (module) => module.CompositeButton
      ),
    { loading: Loading }
  ),
  input: dynamic(
    () =>
      import("@/examples/base/composite-input").then(
        (module) => module.CompositeInput
      ),
    { loading: Loading }
  ),
  float: dynamic(
    () =>
      import("@/examples/base/composite-float").then(
        (module) => module.CompositeFloat
      ),
    { loading: Loading }
  ),
  motion: dynamic(
    () =>
      import("@/examples/base/composite-motion").then(
        (module) => module.CompositeMotion
      ),
    { loading: Loading }
  ),
  drag: dynamic(
    () =>
      import("@/examples/base/composite-drag").then(
        (module) => module.CompositeDrag
      ),
    { loading: Loading }
  ),
  drop: dynamic(
    () =>
      import("@/examples/base/composite-drop").then(
        (module) => module.CompositeDrop
      ),
    { loading: Loading }
  ),
  sort: dynamic(
    () =>
      import("@/examples/base/composite-sort").then(
        (module) => module.CompositeSort
      ),
    { loading: Loading }
  ),
  scroll: dynamic(
    () =>
      import("@/examples/base/composite-scroll").then(
        (module) => module.CompositeScroll
      ),
    { loading: Loading }
  ),
  fade: dynamic(
    () =>
      import("@/examples/base/composite-fade").then(
        (module) => module.CompositeFade
      ),
    { loading: Loading }
  ),
  resize: dynamic(
    () =>
      import("@/examples/base/composite-resize").then(
        (module) => module.CompositeResize
      ),
    { loading: Loading }
  ),
  swipe: dynamic(
    () =>
      import("@/examples/base/composite-swipe").then(
        (module) => module.CompositeSwipe
      ),
    { loading: Loading }
  ),
  "context-menu": dynamic(
    () =>
      import("@/examples/base/composite-context-menu").then(
        (module) => module.CompositeContextMenu
      ),
    { loading: Loading }
  ),
  avatar: dynamic(
    () =>
      import("@/examples/base/composite-avatar").then(
        (module) => module.CompositeAvatar
      ),
    { loading: Loading }
  ),
  card: dynamic(
    () =>
      import("@/examples/base/composite-card").then(
        (module) => module.CompositeCard
      ),
    { loading: Loading }
  ),
  "search-input": dynamic(
    () =>
      import("@/examples/base/composite-search-input").then(
        (module) => module.CompositeSearchInput
      ),
    { loading: Loading }
  ),
  tooltip: dynamic(
    () =>
      import("@/examples/base/composite-tooltip").then(
        (module) => module.CompositeTooltip
      ),
    { loading: Loading }
  ),
  "tab-strip": dynamic(
    () =>
      import("@/examples/base/composite-tab-strip").then(
        (module) => module.CompositeTabStrip
      ),
    { loading: Loading }
  ),
  drawer: dynamic(
    () =>
      import("@/examples/base/composite-drawer").then(
        (module) => module.CompositeDrawer
      ),
    { loading: Loading }
  ),
  carousel: dynamic(
    () =>
      import("@/examples/base/composite-carousel").then(
        (module) => module.CompositeCarousel
      ),
    { loading: Loading }
  ),
  kanban: dynamic(
    () =>
      import("@/examples/base/composite-kanban").then(
        (module) => module.CompositeKanban
      ),
    { loading: Loading }
  ),
}
export const stages: Record<DrawerStep, React.ComponentType<LessonValues>> = {
  Surface: dynamic(
    () =>
      import("@/examples/base/composite-drawer").then(
        (module) => module.CompositeDrawerSurface
      ),
    { loading: Loading }
  ),
  Content: dynamic(
    () =>
      import("@/examples/base/composite-drawer").then(
        (module) => module.CompositeDrawerContent
      ),
    { loading: Loading }
  ),
  Float: dynamic(
    () =>
      import("@/examples/base/composite-drawer").then(
        (module) => module.CompositeDrawerFloat
      ),
    { loading: Loading }
  ),
  Fade: dynamic(
    () =>
      import("@/examples/base/composite-drawer").then(
        (module) => module.CompositeDrawerFade
      ),
    { loading: Loading }
  ),
  Resize: dynamic(
    () =>
      import("@/examples/base/composite-drawer").then(
        (module) => module.CompositeDrawerResize
      ),
    { loading: Loading }
  ),
  Motion: dynamic(
    () =>
      import("@/examples/base/composite-drawer").then(
        (module) => module.CompositeDrawer
      ),
    { loading: Loading }
  ),
}
export const originals: Partial<Record<CompositeId, React.ComponentType>> = {
  avatar: dynamic(
    () => import("./originals/avatar").then((module) => module.OriginalAvatar),
    { loading: Loading }
  ),
  card: dynamic(
    () => import("./originals/card").then((module) => module.OriginalCard),
    { loading: Loading }
  ),
  "search-input": dynamic(
    () =>
      import("./originals/search-input").then(
        (module) => module.OriginalSearchInput
      ),
    { loading: Loading }
  ),
  tooltip: dynamic(
    () =>
      import("./originals/tooltip").then((module) => module.OriginalTooltip),
    { loading: Loading }
  ),
  "tab-strip": dynamic(
    () =>
      import("./originals/tab-strip").then((module) => module.OriginalTabStrip),
    { loading: Loading }
  ),
  drawer: dynamic(
    () => import("./originals/drawer").then((module) => module.OriginalDrawer),
    { loading: Loading }
  ),
  carousel: dynamic(
    () =>
      import("./originals/carousel").then((module) => module.OriginalCarousel),
    { loading: Loading }
  ),
  kanban: dynamic(
    () => import("./originals/kanban").then((module) => module.OriginalKanban),
    { loading: Loading }
  ),
}
