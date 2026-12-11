import { registryItemSchema, type Registry } from "shadcn/schema"
import { z } from "zod"

import { fonts } from "@/registry/fonts"

import { blocks } from "./blocks/_registry"
import { components } from "./components/_registry"
import { examples } from "./examples/_registry"
import { hooks } from "./hooks/_registry"
import { internal } from "./internal/_registry"
import { lib } from "./lib/_registry"
import { UI_SDK_DEPENDENCIES } from "./ui-sdk-version"
import { ui } from "./ui/_registry"

// Shared between index and style. The bare `@layer ui-sdk` statement comes
// first so UI SDK's own CSS sits below every other layer.
const UI_SDK_STYLE = {
  type: "registry:style",
  dependencies: [
    "class-variance-authority",
    "cn",
    "lucide-react",
    ...UI_SDK_DEPENDENCIES,
  ],
  devDependencies: ["tw-animate-css", "shadcn"],
  registryDependencies: ["utils"],
  css: {
    "@layer ui-sdk": {},
    '@import "@ui-sdk/core/layer.css"': {},
    '@import "tw-animate-css"': {},
    '@import "shadcn/tailwind.css"': {},
    "@layer base": {
      "*": {
        "@apply border-border outline-ring/50": {},
      },
      body: {
        "@apply bg-background text-foreground": {},
      },
    },
  },
  cssVars: {},
  files: [],
}

export const registry = {
  name: "Fabricator UI",
  homepage: "https://fabricator.sharphaw.com",
  items: z.array(registryItemSchema).parse([
    {
      name: "index",
      ...UI_SDK_STYLE,
    },
    {
      name: "style",
      ...UI_SDK_STYLE,
    },
    ...ui,
    ...examples,
    ...lib,
    ...components,
    ...blocks,
    ...hooks,
    ...internal,
    ...fonts,
  ]),
} satisfies Registry
