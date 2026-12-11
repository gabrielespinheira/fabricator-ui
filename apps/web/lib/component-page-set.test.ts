import { readdirSync, readFileSync } from "node:fs"
import path from "node:path"
import { describe, expect, it } from "vitest"

import { ui } from "@/registry/bases/base/ui/_registry"
import {
  FABRICATOR_EXCLUDED_ITEMS,
  fabricatorItems,
} from "@/registry/fabricator/registry"
import { nativeItems } from "@/registry/native/_registry"

import { isReactNativeOnlyPage } from "./component-page"

// Every published component has one docs page, with a half for each platform
// it ships on, and every component page has a component behind it. A gap goes
// in one of these lists with the reason, and leaves it when it closes.

/** Published on the web, documented on another component's page. */
const WEB_ITEMS_WITHOUT_PAGE: Record<string, string> = {
  form: "Kept for shadcn compatibility; Field documents it.",
}

/** Published on the web, while the page has only its React Native half. */
const WEB_ITEMS_ON_REACT_NATIVE_ONLY_PAGES: Record<string, string> = {
  density: "Documented under Foundations until the React half is written.",
  direction:
    "The web page redirected to /docs until the React half is written.",
  sonner: "The web page redirected to Toast until the React half is written.",
}

/** Component pages with no component behind them. */
const PAGES_WITHOUT_COMPONENT: Record<string, string> = {
  typography: "A guide to text styles; moves to Foundations.",
}

const PAGES_DIRECTORY = path.join(process.cwd(), "content/docs/components")

const pages = new Map(
  readdirSync(PAGES_DIRECTORY)
    .filter((file) => file.endsWith(".mdx"))
    .map((file) => [
      file.replace(/\.mdx$/, ""),
      isReactNativeOnlyPage(
        readFileSync(path.join(PAGES_DIRECTORY, file), "utf8")
      ),
    ])
)

const webItems = new Set(
  [...ui, ...fabricatorItems]
    .filter(
      (item) =>
        item.type === "registry:ui" && !(item.name in FABRICATOR_EXCLUDED_ITEMS)
    )
    .map((item) => item.name)
)

const nativeComponents = new Set(
  nativeItems
    .filter((item) => item.type === "registry:ui")
    .map((item) => item.name)
)

describe("component pages", () => {
  it("has a page for every published web component", () => {
    expect(
      [...webItems].filter(
        (name) => !pages.has(name) && !(name in WEB_ITEMS_WITHOUT_PAGE)
      )
    ).toEqual([])
  })

  it("has a page for every published React Native component", () => {
    expect([...nativeComponents].filter((name) => !pages.has(name))).toEqual([])
  })

  it("gives every web component a React half", () => {
    expect(
      [...webItems].filter(
        (name) =>
          pages.get(name) === true &&
          !(name in WEB_ITEMS_ON_REACT_NATIVE_ONLY_PAGES)
      )
    ).toEqual([])
  })

  it("has a component behind every page", () => {
    expect(
      [...pages.keys()].filter(
        (name) =>
          !webItems.has(name) &&
          !nativeComponents.has(name) &&
          !(name in PAGES_WITHOUT_COMPONENT)
      )
    ).toEqual([])
  })

  it("keeps the exceptions to gaps that are still open", () => {
    expect(
      Object.keys(WEB_ITEMS_WITHOUT_PAGE).filter(
        (name) => !webItems.has(name) || pages.has(name)
      )
    ).toEqual([])
    expect(
      Object.keys(WEB_ITEMS_ON_REACT_NATIVE_ONLY_PAGES).filter(
        (name) => pages.get(name) !== true
      )
    ).toEqual([])
    expect(
      Object.keys(PAGES_WITHOUT_COMPONENT).filter(
        (name) =>
          !pages.has(name) || webItems.has(name) || nativeComponents.has(name)
      )
    ).toEqual([])
  })
})
