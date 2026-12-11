/* eslint-disable react-hooks/static-components */
import * as React from "react"
import { type Metadata } from "next"
import { notFound } from "next/navigation"

import { siteConfig } from "@/lib/config"
import {
  getDemoItem,
  getRegistryComponent,
  getRegistryItem,
} from "@/lib/registry"
import { getRawStyleClass, UI_SDK_STYLE_NAME } from "@/lib/site-style"
import { absoluteUrl } from "@/lib/utils"
import { BASES } from "@/registry/bases"
import { getStyle, siteStyles, type Style } from "@/registry/site-styles"
import "@/app/legacy-themes.css"
import "@/app/style-registry.css"

import { AgentConsole } from "./agent-console"
import { ComponentPreview } from "./component-preview"
import { RawStyleScope } from "./raw-style-scope"

export const revalidate = false
export const dynamic = "force-static"

// Examples that fill a whole screen render in a frame of their own.
const FRAME_EXAMPLE_PREFIXES = [
  "sidebar-",
  "app-shell-",
  "app-nav-",
  "workspace-switcher-",
  "user-menu-",
  "event-calendar-",
  "kanban-",
  "canvas-",
]
export const dynamicParams = false

// On UI SDK, only the docs' framed demos and the Fabricator blocks render
// here (the Base option, /create's Look step).
function getViewStyle(styleName: string) {
  if (styleName === UI_SDK_STYLE_NAME) return { name: UI_SDK_STYLE_NAME }
  return getStyle(styleName)
}

const getCachedRegistryItem = React.cache(
  async (name: string, styleName: Style["name"] | typeof UI_SDK_STYLE_NAME) => {
    // Try registry item first, then fallback to demo item (for examples).
    const item = await getRegistryItem(name, styleName)
    if (item) {
      return item
    }
    return await getDemoItem(name, styleName)
  }
)

export async function generateMetadata({
  params,
}: {
  params: Promise<{
    style: string
    name: string
  }>
}): Promise<Metadata> {
  const { style: styleName, name } = await params
  const style = getViewStyle(styleName)

  if (!style) {
    return {}
  }

  const item = await getCachedRegistryItem(name, style.name)

  if (!item) {
    return {}
  }

  const title = item.name
  const description = item.description

  return {
    title: item.name,
    description,
    openGraph: {
      title,
      description,
      type: "article",
      url: absoluteUrl(`/view/${style.name}/${item.name}`),
      images: [
        {
          url: siteConfig.ogImage,
          width: 1200,
          height: 630,
          alt: siteConfig.name,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [siteConfig.ogImage],
    },
  }
}

export async function generateStaticParams() {
  const { Index } = await import("@/registry/__index__")
  const { ExamplesIndex } = await import("@/examples/__index__")
  const params: Array<{ style: string; name: string }> = []

  for (const style of siteStyles) {
    // Every rendered style is base-prefixed (e.g., base-nova).
    const base = BASES.find(({ name }) => style.name.startsWith(`${name}-`))
    if (base) {
      const baseName = base.name

      // Add examples from ExamplesIndex.
      const examples = ExamplesIndex[baseName]
      if (examples) {
        for (const exampleName of Object.keys(examples)) {
          if (
            FRAME_EXAMPLE_PREFIXES.some((prefix) =>
              exampleName.startsWith(prefix)
            )
          ) {
            params.push({
              style: style.name,
              name: exampleName,
            })
          }
        }
      }

      // Fabricator styles also render the base's blocks (from raw sources).
      if (getRawStyleClass(style.name)) {
        const { Index: BasesIndex } = await import("@/registry/bases/__index__")
        for (const item of Object.values(BasesIndex[baseName] ?? {})) {
          // Blocks for the gallery; examples so style-map edits can be
          // previewed live (raw sources + the style's CSS, no compile step).
          if (
            item.type === "registry:block" ||
            item.type === "registry:example"
          ) {
            params.push({ style: style.name, name: item.name })
          }
        }
        // Fabricator's own blocks, compiled into styles/<style>/blocks/.
        for (const item of Object.values(Index[style.name] ?? {})) {
          if (item.type === "registry:block") {
            params.push({ style: style.name, name: item.name })
          }
        }
      }
    }
  }

  // UI SDK: the docs' framed demos and /create's Look blocks.
  for (const exampleName of Object.keys(
    ExamplesIndex[UI_SDK_STYLE_NAME] ?? {}
  )) {
    if (
      FRAME_EXAMPLE_PREFIXES.some((prefix) => exampleName.startsWith(prefix))
    ) {
      params.push({ style: UI_SDK_STYLE_NAME, name: exampleName })
    }
  }
  for (const item of Object.values(Index[UI_SDK_STYLE_NAME] ?? {})) {
    if (
      item.type === "registry:block" &&
      item.files?.[0]?.path.startsWith("styles/")
    ) {
      params.push({ style: UI_SDK_STYLE_NAME, name: item.name })
    }
  }

  return params
}

export default async function BlockPage({
  params,
}: {
  params: Promise<{
    style: string
    name: string
  }>
}) {
  const { style: styleName, name } = await params
  const style = getViewStyle(styleName)

  if (!style) {
    return notFound()
  }

  const item = await getCachedRegistryItem(name, style.name)
  const Component = getRegistryComponent(name, style.name)

  if (!item || !Component) {
    return notFound()
  }

  // Compiled blocks (styles/<style>/…) already carry the style's classes.
  const isCompiled = item.files?.[0]?.path.startsWith("styles/")
  const rawStyleClass = isCompiled ? null : getRawStyleClass(style.name)

  return (
    <ComponentPreview>
      {rawStyleClass ? (
        <RawStyleScope className={rawStyleClass}>
          <Component />
        </RawStyleScope>
      ) : (
        <Component />
      )}
      {process.env.NODE_ENV === "development" &&
        style.name === UI_SDK_STYLE_NAME && <AgentConsole />}
    </ComponentPreview>
  )
}
