import { describe, expect, it } from "vitest"

import {
  getRegistryBuildPlan,
  isCommittedRegistryOutput,
  isGeneratedRegistryPath,
} from "./registry-watch-model"

const WEB = { styles: ["base-fabricator"], registries: [], native: false }
const NATIVE = { styles: [], registries: [], native: true }
const BOTH = { styles: ["base-fabricator"], registries: [], native: true }
const DEMO = {
  styles: ["base-fabricator"],
  registries: ["base-fabricator"],
  native: false,
}
const NOTHING = {
  indexes: false,
  examples: false,
  styles: [],
  registries: [],
  native: false,
}

describe("the registry's generated paths", () => {
  it.each([
    "registry/__index__.tsx",
    "registry/__blocks__.json",
    "registry/__components__/base-fabricator.tsx",
    "registry/bases/__index__.tsx",
    "registry/bases/__components__/base.tsx",
    "examples/__index__.tsx",
    "examples/__components__/index.tsx",
    "examples/native/__index__.ts",
    "public/r/index.json",
    "public/r/icons/index.json",
  ])("formats committed %s like the full build", (file) => {
    expect(isCommittedRegistryOutput(file)).toBe(true)
    expect(isGeneratedRegistryPath(file)).toBe(true)
  })

  it.each([
    "registry/styles/style-fabricator.css",
    "registry/styles/style-native.css",
    "registry/styles/style-nova.css",
    "registry/base-fabricator/ui/button.tsx",
    "registry/radix-nova/registry.ts",
    "examples/__styles__/base-fabricator/button-demo.tsx",
    "styles/base-fabricator/ui/button.tsx",
    "styles/native/ui/button.tsx",
    "public/r/styles/base-fabricator/button.json",
    "generated/explorer/catalog.json",
    "app/fabricator.css",
  ])("never rebuilds for %s, which a build writes", (file) => {
    expect(isGeneratedRegistryPath(file)).toBe(true)
    expect(getRegistryBuildPlan([file], BOTH)).toEqual(NOTHING)
  })

  it("leaves authored files to their builds", () => {
    expect(isGeneratedRegistryPath("registry/bases/base/ui/button.tsx")).toBe(
      false
    )
    expect(isCommittedRegistryOutput("registry/bases/base/ui/button.tsx")).toBe(
      false
    )
  })
})

describe("what a change rebuilds", () => {
  it.each([
    "registry/bases/base/ui/button.tsx",
    "registry/bases/radix/_registry.ts",
    "registry/fabricator/base/ui/hold-button.tsx",
    "registry/fabricator/registry.ts",
    "registry/styles/fabricator/button.css",
  ])("compiles the styles and their indexes for %s", (file) => {
    expect(getRegistryBuildPlan([file], WEB)).toEqual({
      ...NOTHING,
      indexes: true,
      styles: ["base-fabricator"],
    })
  })

  it.each([
    "examples/base/button-demo.tsx",
    "examples/radix/button-demo.tsx",
    "registry/fabricator/site-examples/base/button-demo.tsx",
  ])("rebuilds the examples for %s", (file) => {
    expect(getRegistryBuildPlan([file], WEB).examples).toBe(true)
  })

  it.each([
    "registry/native/ui/button.tsx",
    "registry/native/parity-exceptions.json",
    "registry/styles/native/button.css",
    "examples/native/button-example.tsx",
    "registry/fabricator/native-theme.ts",
    "registry/fabricator/shared/lib/slide-to-confirm-model.ts",
    "content/docs/components/base/stepper.mdx",
  ])("rebuilds the native registry for %s", (file) => {
    expect(getRegistryBuildPlan([file], NATIVE)).toEqual({
      ...NOTHING,
      native: true,
    })
  })

  it("rebuilds a shared model on both platforms", () => {
    expect(
      getRegistryBuildPlan(
        ["registry/fabricator/shared/lib/slide-to-confirm-model.ts"],
        BOTH
      )
    ).toEqual({
      indexes: true,
      examples: false,
      styles: ["base-fabricator"],
      registries: [],
      native: true,
    })
  })

  it.each([
    "registry/bases/base/blocks/login-01/page.tsx",
    "registry/fabricator/shared/blocks/finance-01/page.tsx",
    "registry/fabricator/blocks.ts",
  ])("republishes the registry the demos read blocks from for %s", (file) => {
    expect(getRegistryBuildPlan([file], DEMO).registries).toEqual([
      "base-fabricator",
    ])
  })

  it("leaves the published registry alone for a component", () => {
    expect(
      getRegistryBuildPlan(["registry/bases/base/ui/button.tsx"], DEMO)
        .registries
    ).toEqual([])
  })

  it("only builds what the watcher was started for", () => {
    expect(
      getRegistryBuildPlan(["registry/native/ui/button.tsx"], WEB)
    ).toEqual(NOTHING)
    expect(
      getRegistryBuildPlan(["registry/bases/base/ui/button.tsx"], NATIVE)
    ).toEqual(NOTHING)
  })

  it.each([
    "registry/native/lib/slider-model.test.ts",
    "content/docs/changelog/unreleased.mdx",
    "app/(app)/page.tsx",
  ])("ignores %s", (file) => {
    expect(getRegistryBuildPlan([file], BOTH)).toEqual(NOTHING)
  })
})
