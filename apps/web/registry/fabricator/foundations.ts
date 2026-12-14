// Fabricator UI foundations: surfaces, interaction overlays, focus, motion,
// density, scrollbars and scroll fades.
//
// This module is the single source of truth. The registry build turns it into
// the `foundations` registry item (installed with every Fabricator
// component), the /init payload adds it to new projects, and the website's
// app/fabricator.css is generated from it.
//
// Every token here has a new name, so installing it never overwrites a
// project's shadcn tokens (AGENTS.md, contract item 4). The Fabricator colour
// palette for the shadcn token names lives in FABRICATOR_PALETTE below and is
// only applied by the `fabricator` preset. The colour roles (primary,
// secondary, info, success, warning, destructive) come from color-roles.ts.

import type { CssObject } from "@/registry/fabricator/css-object"
import { DENSITY_CSS } from "@/registry/fabricator/density"
import {
  FABRICATOR_PALETTE,
  FABRICATOR_TOKENS,
  PALETTE_LINKS,
  SURFACE_PALETTE_LINKS,
  type CssVars,
} from "@/registry/fabricator/foundation-tokens"
import { LOADER_CSS } from "@/registry/fabricator/loader"
import { MOTION_CSS } from "@/registry/fabricator/motion"
import {
  DEFAULT_RADIUS_SHAPE,
  RADIUS_BASE_CSS,
  RADIUS_SHAPES,
  RADIUS_SUPPORTS_CSS,
  SHAPE_ROOT_RADIUS,
  toChangedShapeVars,
} from "@/registry/fabricator/radius"
import { SCROLL_FADE_CSS } from "@/registry/fabricator/scroll-fade"
import { TYPE_SCALE } from "@/registry/fabricator/type-scale"

export type { CssObject }
export { FABRICATOR_PALETTE, PALETTE_LINKS, SURFACE_PALETTE_LINKS }

// --- Foundations ------------------------------------------------------------

// Apple engines expose a smoothing preference. Other platforms use their
// own rasterizer. The React package applies this to its own elements only.
export const TEXT_RENDERING = {
  "-webkit-font-smoothing": "antialiased",
  "-moz-osx-font-smoothing": "grayscale",
  "text-rendering": "optimizeLegibility",
  "font-kerning": "normal",
  "font-optical-sizing": "auto",
}

export const FABRICATOR_FOUNDATIONS: { cssVars: CssVars; css: CssObject } = {
  cssVars: FABRICATOR_TOKENS,
  css: {
    "@layer base": {
      html: {
        ...TEXT_RENDERING,
        "font-synthesis": "style",
        "-webkit-tap-highlight-color": "transparent",
      },
      // Form controls have their own user-agent text-rendering declaration.
      ":where(button, input, select, textarea, optgroup, option), ::file-selector-button":
        {
          "text-rendering": "inherit",
        },
      // Chrome paints a caret in a field it hasn't focused when a click
      // focuses a container around it (a tab panel, a dialog) and leaves the
      // selection beside the field. Only the focused field shows one.
      ":where(input, textarea):not(:focus)": {
        "caret-color": "transparent",
      },
      // Native parts (scrollbars, form controls, autofill, the date and
      // colour pickers) follow the theme, not the OS.
      ":root": { "color-scheme": "light" },
      ".dark": { "color-scheme": "dark" },
      // Thin, low-contrast scrollbars that darken on hover. Fine pointers
      // only: touch devices keep their native overlay scrollbars.
      "@media (pointer: fine)": {
        "*": {
          "scrollbar-width": "thin",
          "scrollbar-color": "rgb(var(--overlay) / 0.08) transparent",
        },
        "::-webkit-scrollbar": { width: "10px", height: "10px" },
        "::-webkit-scrollbar-track, ::-webkit-scrollbar-corner": {
          background: "transparent",
        },
        "::-webkit-scrollbar-thumb": {
          "background-color": "rgb(var(--overlay) / 0.08)",
          border: "3px solid transparent",
          "background-clip": "content-box",
          "border-radius": "9999px",
        },
        "::-webkit-scrollbar-thumb:vertical": {
          "border-left-width": "1px",
          "border-right-width": "5px",
        },
        "::-webkit-scrollbar-thumb:horizontal": {
          "border-top-width": "1px",
          "border-bottom-width": "5px",
        },
        "::-webkit-scrollbar-thumb:hover": {
          "background-color": "rgb(var(--overlay) / 0.12)",
        },
        "::-webkit-scrollbar-thumb:active": {
          "background-color": "rgb(var(--overlay) / 0.16)",
        },
      },
      // Asked for more contrast: a thumb you can find and a visible track.
      "@media (pointer: fine) and (prefers-contrast: more)": {
        "*": {
          "scrollbar-color":
            "rgb(var(--overlay) / 0.55) rgb(var(--overlay) / 0.06)",
        },
        "::-webkit-scrollbar-track": {
          background: "rgb(var(--overlay) / 0.06)",
        },
        "::-webkit-scrollbar-thumb, ::-webkit-scrollbar-thumb:hover, ::-webkit-scrollbar-thumb:active":
          { "background-color": "rgb(var(--overlay) / 0.55)" },
      },
      // Forced colours (Windows contrast themes) drop every box-shadow, so
      // shadow rings, focus rings and tinted fills vanish. Draw edges with
      // outlines in system colours instead. `!important` in the base layer
      // beats the utilities components set (`outline-none`, their fills).
      "@media (forced-colors: active)": {
        "[data-slot=dialog-content], [data-slot=alert-dialog-content], [data-slot=sheet-content], [data-slot=drawer-content], [data-slot=popover-content], [data-slot=dropdown-menu-content], [data-slot=dropdown-menu-sub-content], [data-slot=context-menu-content], [data-slot=context-menu-sub-content], [data-slot=menubar-content], [data-slot=select-content], [data-slot=combobox-content], [data-slot=hover-card-content], [data-slot=tooltip-content], [data-slot=toast], [data-slot=toolbar]":
          { outline: "1px solid CanvasText !important" },
        "[data-slot=button], [data-slot=toggle], [data-slot=tabs-trigger]": {
          outline: "1px solid ButtonText !important",
          "outline-offset": "-1px !important",
        },
        // Fills that carry state keep their meaning in system colours.
        "[data-slot=tabs-trigger]:is([data-active], [data-state=active], [data-selected]), [data-slot=toggle]:is([data-pressed], [data-state=on], [data-selected]), :is([role=option], [role^=menuitem]):is([data-highlighted], [data-focused])":
          {
            "forced-color-adjust": "none !important",
            "background-color": "SelectedItem !important",
            color: "SelectedItemText !important",
          },
        "[data-slot=switch]": {
          "forced-color-adjust": "none !important",
          "background-color": "Canvas !important",
          outline: "1px solid CanvasText !important",
        },
        "[data-slot=switch]:is([data-checked], [data-state=checked], [data-selected], :checked), [data-slot=slider-range], [data-slot=progress-indicator]":
          {
            "forced-color-adjust": "none !important",
            "background-color": "Highlight !important",
          },
        "[data-slot=switch-thumb]": {
          "forced-color-adjust": "none !important",
        },
        "[data-slot=switch-thumb]::before, input[data-slot=switch]::before": {
          "background-color": "CanvasText !important",
        },
        "[data-slot=switch]:is([data-checked], [data-state=checked], [data-selected]) [data-slot=switch-thumb]::before, input[data-slot=switch]:checked::before":
          { "background-color": "HighlightText !important" },
        "[data-slot=slider-track], [data-slot=progress-track], [data-slot=progress]:not(:has([data-slot=progress-track]))":
          { outline: "1px solid CanvasText !important" },
        ":disabled, [aria-disabled=true], [data-disabled]": {
          color: "GrayText !important",
        },
        // Colour is the content here: swatches, chart series and code
        // tokens keep the colours they were given.
        "[data-slot^=color-picker-swatch], [data-slot=color-picker-area], [data-slot=color-picker-hue], [data-slot=color-picker-alpha], [data-slot=chart] svg, [data-slot=syntax-highlight]":
          { "forced-color-adjust": "none !important" },
        // Last, so a focused button's ring beats its resting edge.
        ":focus-visible": {
          outline: "2px solid Highlight !important",
          "outline-offset": "2px !important",
        },
      },
      // Reduced motion: fewer and gentler, not none. Enter/exit animations
      // keep their fades and drop slides, zooms, blur and the press.
      // `!important` in the base layer beats the motion utilities and the
      // speed switches, whatever speed is set.
      "@media (prefers-reduced-motion: reduce)": {
        "*, ::before, ::after": {
          "--tw-enter-translate-x": "0 !important",
          "--tw-enter-translate-y": "0 !important",
          "--tw-exit-translate-x": "0 !important",
          "--tw-exit-translate-y": "0 !important",
          "--tw-enter-scale": "1 !important",
          "--tw-exit-scale": "1 !important",
          "--tw-enter-blur": "0 !important",
          "--tw-exit-blur": "0 !important",
          "--motion-press-scale": "1 !important",
        },
      },
      // The look's corner shape for every element (radius.ts).
      ...RADIUS_BASE_CSS,
    },
    // The squircle scale, where the browser draws `corner-shape`.
    ...RADIUS_SUPPORTS_CSS,
    // Speeds (data-motion) and the motion utilities (motion-popup, …).
    ...MOTION_CSS,
    // Densities (data-density) and the density-* utilities.
    ...DENSITY_CSS,
    ...Object.fromEntries(
      Object.keys(TYPE_SCALE).map((role) => [
        `@utility type-${role}`,
        {
          "font-size": `var(--type-${role}-size)`,
          "line-height": `var(--type-${role}-leading)`,
        },
      ])
    ),
    // Loaders (data-loader), the loader-* utilities and the blueprint sweep.
    ...LOADER_CSS,
    // Eased scroll fades (scroll-fade-*, scroll-fade-inset-*, sticky-fade-*).
    ...SCROLL_FADE_CSS,
    // An indeterminate Progress: a segment sweeps from before the track's
    // start to past its end. The track is an inline-size container, so cqi is
    // its width; --progress-sweep is -1 in right-to-left text.
    "@keyframes fabricator-progress-sweep": {
      from: { translate: "calc(-100% * var(--progress-sweep, 1)) 0" },
      to: { translate: "calc(100cqi * var(--progress-sweep, 1)) 0" },
    },
    "@utility scrollbar-hide": {
      "-ms-overflow-style": "none",
      "scrollbar-width": "none",
      "&::-webkit-scrollbar": { display: "none" },
    },
    // Optically centre text in fixed-height controls.
    "@utility text-box-trim": {
      "text-box": "trim-both cap alphabetic",
    },
    // Set weight on its own axis through CSS. An inherited 'wght' setting
    // would override font-normal on a nested caption and skip static cuts.
    "@utility weight-normal": {
      "font-weight": "400",
      "font-variation-settings": "'opsz' 14",
    },
    "@utility weight-medium": {
      "font-weight": FABRICATOR_PALETTE.theme["font-weight-medium"],
      "font-variation-settings": "'opsz' 16",
    },
    "@utility weight-semibold": {
      "font-weight": FABRICATOR_PALETTE.theme["font-weight-semibold"],
      "font-variation-settings": "'opsz' 18",
    },
    "@utility weight-bold": {
      "font-weight": "700",
      "font-variation-settings": "'opsz' 25",
    },
  },
}

// --- CSS output -------------------------------------------------------------

export function serializeCss(object: CssObject, indent = ""): string {
  return Object.entries(object)
    .map(([key, value]) =>
      typeof value === "string"
        ? `${indent}${key}: ${value};`
        : `${indent}${key} {\n${serializeCss(value, `${indent}  `)}\n${indent}}`
    )
    .join("\n")
}

function vars(entries: Record<string, string>, indent = "  ") {
  return Object.entries(entries)
    .map(([name, value]) => `${indent}--${name}: ${value};`)
    .join("\n")
}

/**
 * The foundations and palette as a stylesheet, for the website. The selectors
 * are one notch more specific than `:root`/`.dark` so they win over tokens a
 * stylesheet defines later in the same file. The palette is linked to the
 * surfaces and the colour roles, so the site's settings retint everything.
 */
export function toFabricatorStylesheet({
  light = "html:root",
  dark = "html.dark",
}: { light?: string; dark?: string } = {}) {
  return [
    "/* Generated from registry/fabricator/foundations.ts by scripts/build-registry.mts. Do not edit. */",
    `${light} {\n${vars({ ...FABRICATOR_FOUNDATIONS.cssVars.light, ...FABRICATOR_PALETTE.light, ...PALETTE_LINKS.light })}\n}`,
    `${dark} {\n${vars({ ...FABRICATOR_FOUNDATIONS.cssVars.dark, ...FABRICATOR_PALETTE.dark, ...PALETTE_LINKS.dark })}\n}`,
    `@theme inline {\n${vars({ ...FABRICATOR_FOUNDATIONS.cssVars.theme, ...FABRICATOR_PALETTE.theme })}\n}`,
    // The site's shape setting (data-radius, lib/site-settings.ts).
    ...RADIUS_SHAPES.filter((shape) => shape !== DEFAULT_RADIUS_SHAPE).map(
      (shape) =>
        `html[data-radius="${shape}"]:root {\n${vars({ ...toChangedShapeVars(shape), radius: SHAPE_ROOT_RADIUS[shape] })}\n}`
    ),
    serializeCss(FABRICATOR_FOUNDATIONS.css),
    "",
  ].join("\n\n")
}
