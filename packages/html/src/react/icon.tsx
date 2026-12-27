import { type ComponentType, createElement } from "react"
import { createThemedIcon } from "@fabricator-ui/icons/themed"

type IconComponent = ComponentType<Record<string, unknown>>
/** The duotone drawing, whose lines are the outline, and the fill. */
type IconData = Parameters<typeof createThemedIcon>

/**
 * `<fab-icon name="house">`: each icon is a JSON file beside the runtime,
 * fetched once and drawn by Fabricator Icons' own `createThemedIcon`, so a page
 * loads only the icons it shows and they follow its theme's icon style.
 */
export function createIconLoader(base: string) {
  const loaded = new Map<string, IconComponent | null>()
  const loading = new Map<string, Promise<void>>()

  function preload(names: Iterable<string>) {
    return Promise.all(
      [...names].map((name) => {
        const existing = loading.get(name)
        if (existing) return existing
        const task = fetch(new URL(`${encodeURIComponent(name)}.json`, base))
          .then((response) =>
            response.ok ? (response.json() as Promise<IconData>) : null
          )
          .then((data) => {
            loaded.set(name, data ? createThemedIcon(...data) : null)
          })
          .catch(() => {
            loaded.set(name, null)
          })
        loading.set(name, task)
        return task
      })
    ).then(() => undefined)
  }

  function Icon({ name, ...props }: Record<string, unknown>) {
    const Loaded = typeof name === "string" ? loaded.get(name) : undefined
    if (Loaded) return createElement(Loaded, props)
    // Unknown names keep an icon's box, so nothing around them moves.
    return createElement("svg", {
      "aria-hidden": true,
      width: 24,
      height: 24,
      viewBox: "0 0 24 24",
      className: props.className,
      "data-fab-missing-icon": typeof name === "string" ? name : "",
    })
  }

  return {
    Icon: Icon as IconComponent,
    preload,
    isKnown: (name: string) => loaded.get(name) !== null,
  }
}

export type IconLoader = ReturnType<typeof createIconLoader>
