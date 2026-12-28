import { defineConfig } from "fumadocs-mdx/config"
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
