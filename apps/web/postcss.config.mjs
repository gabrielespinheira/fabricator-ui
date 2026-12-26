import { fastChildSelectors } from "./lib/fast-child-selectors.mjs"

// Tailwind, then its `*:` and `**:` variants unwrapped so the browser can skip
// them by its ancestor filter (lib/fast-child-selectors.mjs). Turbopack, which
// builds the site, takes the plugin object as it is.
const config = {
  plugins: ["@tailwindcss/postcss", fastChildSelectors()],
}
export default config
