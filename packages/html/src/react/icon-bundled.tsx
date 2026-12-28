import { type ComponentType, createElement } from "react"

import type { IconLoader } from "./icon"

type IconComponent = ComponentType<Record<string, unknown>>

/**
 * The standalone file's icons: bundled in, for pages opened from disk where
 * fetch can't reach JSON. `imports` is every icon's themed module, by name.
 */
export function createBundledIconLoader(
  imports: Record<string, () => Promise<{ default: unknown }>>
): IconLoader {
  const loaded = new Map<string, IconComponent | null>()

  function Icon({ name, ...props }: Record<string, unknown>) {
    const Loaded = typeof name === "string" ? loaded.get(name) : undefined
    if (Loaded) return createElement(Loaded, props)
    return createElement("svg", {
      "aria-hidden": true,
      width: 24,
      height: 24,
      viewBox: "0 0 24 24",
      className: props.className,
    })
  }

  return {
    Icon: Icon as IconComponent,
    async preload(names) {
      await Promise.all(
        [...names].map(async (name) => {
          if (loaded.has(name)) return
          loaded.set(
            name,
            Object.hasOwn(imports, name)
              ? ((await imports[name]?.())?.default as IconComponent)
              : null
          )
        })
      )
    },
    isKnown: (name) => loaded.get(name) !== null,
  }
}
