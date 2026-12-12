import type { CssObject } from "@/registry/fabricator/css-object"

// UI SDK draws a popup in place, in the top layer, where Base UI portals it
// to the body. In place it inherits the trigger's type, so a menu opened from
// a heading or a prose block would take its size and leading. This gives it
// the body's, under every utility (no specificity, base layer), and the
// root's `--radius`, which a wrapper may set for its own shape (a pill Input
// Group). `--ui-sdk-root-radius` resolves on the root and inherits as is.
export const UI_SDK_TOP_LAYER_CSS = {
  "@layer base": {
    ":root": { "--ui-sdk-root-radius": "var(--radius)" },
    ":where([data-slot][popover], dialog[data-slot])": {
      "--radius": "var(--ui-sdk-root-radius)",
      "font-family": "var(--font-sans, system-ui, sans-serif)",
      "font-size": "var(--type-body-size)",
      "line-height": "var(--type-body-leading)",
      "font-weight": "400",
      "font-variation-settings": "normal",
      "font-style": "normal",
      "letter-spacing": "normal",
      "text-align": "start",
      "text-indent": "0",
      "text-transform": "none",
      "white-space": "normal",
      color: "var(--foreground)",
    },
  },
} satisfies CssObject
