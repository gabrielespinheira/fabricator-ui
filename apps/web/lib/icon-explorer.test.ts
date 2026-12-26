import type {
  AnimatedCatalogEntry,
  BrandCatalogEntry,
  EmojiCatalogEntry,
  FileCatalogEntry,
  OutlineCatalogEntry,
} from "@fabricator-ui/icons/catalog"
import { describe, expect, it } from "vitest"

import {
  filterByCategory,
  getCategoryOptions,
  getIconImport,
  getIconReleaseKey,
  ICON_SETS,
  ICON_TABS,
  searchGallery,
} from "./icon-explorer"

const house: OutlineCatalogEntry = {
  name: "house",
  set: "outline",
  aliases: ["home"],
  categories: ["buildings", "home"],
  tags: ["living"],
}
const bell: OutlineCatalogEntry = {
  name: "bell",
  set: "outline",
  aliases: [],
  categories: ["notifications"],
  tags: [],
}
const github: BrandCatalogEntry = {
  name: "github",
  set: "brands",
  title: "GitHub",
  group: "Product & dev",
  aliases: [],
  tags: ["git"],
  hex: "#181717",
  source: "Simple Icons",
  license: "CC0-1.0",
}
const animatedBell: AnimatedCatalogEntry = {
  name: "bell",
  set: "animated",
  aliases: [],
  categories: ["notifications"],
  tags: [],
}
const rocket: EmojiCatalogEntry = {
  name: "rocket",
  set: "emoji",
  emoji: "🚀",
  title: "rocket",
  group: "Travel & Places",
  tags: ["launch"],
}

describe("the icon sets", () => {
  it("offers every set after All, on every platform", () => {
    expect(ICON_TABS).toEqual(["all", ...ICON_SETS])
    expect(ICON_SETS).toEqual([
      "outline",
      "fill",
      "duotone",
      "animated",
      "emoji",
      "brands",
      "files",
    ])
  })
})

describe("searchGallery", () => {
  // As the package does, a query without letters or digits returns every icon.
  const catalog = {
    searchIcons: (query: string, { set }: { set?: string } = {}) =>
      [house, bell].filter(
        (entry) =>
          (!set || entry.set === set) &&
          entry.name.includes(query.replace(/[^a-z]/g, ""))
      ),
    searchEmojis: (query: string) =>
      ["", "rocket", "🚀"].includes(query) ? [rocket] : [],
  }

  it("keeps to the set, and searches icons and emoji together in All", () => {
    expect(searchGallery(catalog, "", "emoji")).toEqual([rocket])
    expect(searchGallery(catalog, "", "outline")).toEqual([house, bell])
    expect(searchGallery(catalog, "")).toEqual([house, bell, rocket])
    expect(searchGallery(catalog, "bell")).toEqual([bell])
  })

  it("finds only the emoji when the query is its character", () => {
    expect(searchGallery(catalog, "🚀")).toEqual([rocket])
  })
})

describe("getIconImport", () => {
  it("uses the platform's package and the same component name", () => {
    expect(
      getIconImport({ name: "arrow-right", set: "outline" }, "native")
    ).toBe('import { ArrowRightIcon } from "@fabricator-ui/icons-react-native"')
    expect(
      getIconImport({ name: "file-typescript", set: "files" }, "native")
    ).toBe(
      'import { FileTypescriptIcon } from "@fabricator-ui/icons-react-native/files"'
    )
    expect(getIconImport({ name: "bell", set: "duotone" }, "native")).toBe(
      'import { BellIcon } from "@fabricator-ui/icons-react-native/duotone"'
    )
  })

  it("imports every emoji through the component that takes a character", () => {
    expect(getIconImport(rocket, "native")).toBe(
      'import { Emoji } from "@fabricator-ui/icons-react-native/emoji"'
    )
  })

  it("imports an animated icon from the web package, the only one that animates it", () => {
    expect(getIconImport({ name: "bell", set: "animated" }, "native")).toBe(
      'import { BellIcon } from "@fabricator-ui/icons/animated"'
    )
  })
})

describe("getIconReleaseKey", () => {
  it("identifies each drawing across its UI variants and keeps other sets distinct", () => {
    for (const set of ["outline", "fill", "duotone", "animated"] as const) {
      expect(getIconReleaseKey({ name: "bell", set })).toBe("ui:bell")
    }
    expect(getIconReleaseKey({ name: "bell", set: "brands" })).toBe(
      "brands:bell"
    )
    expect(getIconReleaseKey({ name: "bell", set: "files" })).toBe("files:bell")
    expect(getIconReleaseKey({ name: "bell", set: "emoji" })).toBe("emoji:bell")
  })
})

describe("categories", () => {
  const titles = [
    { name: "buildings", title: "Buildings" },
    { name: "home", title: "Home" },
    { name: "notifications", title: "Notifications" },
  ]

  it("lists outline categories with their counts, skipping empty ones", () => {
    expect(getCategoryOptions([house, bell], titles, "outline")).toEqual([
      { value: "buildings", label: "Buildings", count: 1 },
      { value: "home", label: "Home", count: 1 },
      { value: "notifications", label: "Notifications", count: 1 },
    ])
  })

  it("uses brand groups as the brands' categories", () => {
    expect(getCategoryOptions([github], titles, "brands")).toEqual([
      { value: "Product & dev", label: "Product & dev", count: 1 },
    ])
  })

  it("uses the keyboard's groups as the emoji's categories", () => {
    const group = "Travel & Places"
    expect(getCategoryOptions([rocket], titles, "emoji")).toEqual([
      { value: group, label: group, count: 1 },
    ])
    expect(filterByCategory([bell, rocket], group)).toEqual([rocket])
  })

  it("includes UI categories, brand groups, and file types in All", () => {
    const file: FileCatalogEntry = {
      name: "file-github",
      set: "files",
      aliases: [],
      categories: ["files"],
      tags: ["github"],
    }
    const entries = [bell, animatedBell, github, file]
    expect(getCategoryOptions(entries, titles)).toEqual([
      { value: "notifications", label: "Notifications", count: 2 },
      { value: "Product & dev", label: "Product & dev", count: 1 },
      { value: "files", label: "Files", count: 1 },
    ])
    expect(filterByCategory(entries, "notifications")).toEqual([
      bell,
      animatedBell,
    ])
    expect(filterByCategory(entries, "files")).toEqual([file])
  })

  it("filters by category, or not at all", () => {
    expect(filterByCategory([house, bell, github], "home")).toEqual([house])
    expect(filterByCategory([github], "Product & dev")).toEqual([github])
    expect(filterByCategory([house, bell], null)).toEqual([house, bell])
  })
})
