import { fileURLToPath } from "node:url"
import tsconfigPaths from "vite-tsconfig-paths"
import { configDefaults, defineConfig } from "vitest/config"

export default defineConfig({
  // Expo adapters are excluded from the site's tsconfig, but their tests
  // still need the same shared sources when the device SDKs are mocked.
  resolve: {
    alias: {
      "@/registry/native": fileURLToPath(
        new URL("./registry/native", import.meta.url)
      ),
      "@/registry/fabricator": fileURLToPath(
        new URL("./registry/fabricator", import.meta.url)
      ),
    },
  },
  test: {
    fsModuleCachePath: fileURLToPath(
      new URL("./node_modules/.vitest-cache", import.meta.url)
    ),
    exclude: [
      ...configDefaults.exclude,
      "**/node_modules/**",
      ".next/**",
      "registry/{base,radix,aria}-*/**",
      "styles/**",
      "examples/__styles__/**",
      "content/native-docs/**",
    ],
  },
  plugins: [tsconfigPaths({ ignoreConfigErrors: true })],
})
