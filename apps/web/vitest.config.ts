import { fileURLToPath } from "node:url"
import tsconfigPaths from "vite-tsconfig-paths"
import { configDefaults, defineConfig } from "vitest/config"

export default defineConfig({
  test: {
    fsModuleCachePath: fileURLToPath(
      new URL("./node_modules/.vitest-cache", import.meta.url)
    ),
    exclude: [
      ...configDefaults.exclude,
      "**/node_modules/**",
      ".next/**",
      "registry/{base,ui-sdk,radix,aria}-*/**",
      "styles/**",
      "examples/__styles__/**",
      "content/native-docs/**",
    ],
  },
  plugins: [tsconfigPaths({ ignoreConfigErrors: true })],
})
