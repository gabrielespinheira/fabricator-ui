import { defineConfig, mergeConfig } from "vite"

import { explorerConfig } from "../react/explorer-config.ts"

export default defineConfig(
  mergeConfig(explorerConfig, {
    server: {
      host: "0.0.0.0",
      port: 4110,
      strictPort: true,
    },
    preview: {
      host: "0.0.0.0",
      port: 4110,
      strictPort: true,
    },
  })
)
