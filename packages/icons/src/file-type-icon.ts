import { createElement, lazy, Suspense } from "react"

import {
  FileIcon,
  type FileIconComponent,
  type FileIconProps,
} from "./file-icon.js"
import {
  getFileIconName,
  getFolderIconName,
} from "./generated/file-associations.js"
import { fileComponents } from "./generated/file-components.js"
import { fileImports } from "./generated/file-imports.js"
import { FileIconError } from "./generated/runtime/files.js"

export type FileTypeIconProps = FileIconProps & {
  name: string
  kind?: "file" | "folder"
  open?: boolean
}

// The common icons are in the bundle. A rarer one is a request of its own the
// first time it shows: all of them weigh 120 KB gzipped.
const components = new Map<string, FileIconComponent>(
  Object.entries(fileComponents)
)
const pending = new Map<string, FileIconComponent>()

async function loadFileIcon(id: string) {
  const load = fileImports[id]
  if (!load) throw new FileIconError(`Missing file icon: ${id}`)
  const icon = await load()
  components.set(id, icon.default)
  return icon
}

function getComponent(id: string) {
  const ready = components.get(id) ?? pending.get(id)
  if (ready) return ready
  if (!fileImports[id]) throw new FileIconError(`Missing file icon: ${id}`)
  const Component = lazy(async () => {
    try {
      return await loadFileIcon(id)
    } catch {
      // A request that failed offline costs the drawing, not the page.
      return { default: fileComponents["default-file"]! }
    }
  }) as unknown as FileIconComponent
  pending.set(id, Component)
  return Component
}

export function FileTypeIcon({
  name,
  kind = "file",
  open = false,
  ...props
}: FileTypeIconProps) {
  const id =
    kind === "folder" ? getFolderIconName(name, open) : getFileIconName(name)
  const Component = getComponent(id)
  if (id in fileComponents) return createElement(Component, props)
  // The other drawing of a folder comes with the first, so opening it swaps
  // the icon in the same frame.
  if (kind === "folder") {
    const other = getFolderIconName(name, !open)
    if (!components.has(other)) void loadFileIcon(other).catch(() => {})
  }
  // The empty drawing holds the icon's box while it loads.
  return createElement(
    Suspense,
    {
      fallback: createElement(FileIcon, {
        ...props,
        data: { name: id, node: [] },
      }),
    },
    createElement(Component, props)
  )
}
