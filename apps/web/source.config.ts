import {
  defineCollections,
  defineConfig,
  defineDocs,
} from "fumadocs-mdx/config"
import rehypePrettyCode from "rehype-pretty-code"

import { transformers } from "@/lib/highlight-code"
import { fabricatorShikiTheme } from "@/lib/shiki-fabricator-theme"

export default defineConfig({
  mdxOptions: {
    rehypePlugins: (plugins) => {
      plugins.shift()
      plugins.push([
        rehypePrettyCode,
        {
          // One theme for both: its colours are the --syntax-* tokens.
          theme: {
            dark: fabricatorShikiTheme,
            light: fabricatorShikiTheme,
          },
          transformers,
        },
      ])

      return plugins
    },
  },
})

export const docs = defineDocs({
  dir: "content/docs",
  // TODO: Fix this when we upgrade to zod v4.
  // docs: {
  //   schema: frontmatterSchema.extend({
  //     links: z.optional(
  //       z.object({
  //         doc: z.string().optional(),
  //         api: z.string().optional(),
  //       })
  //     ),
  //   }),
  // },
})

// The React Native half of each component page, written by
// `bun run native:docs` (scripts/build-native-docs.mts). The page at
// /docs/components/<name> shows it when ?platform=react-native.
export const nativeDocs = defineCollections({
  type: "doc",
  dir: "content/native-docs",
})
