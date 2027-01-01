import type { CssObject } from "@/registry/fabricator/css-object"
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
import { DENSITY_CSS } from "@/registry/fabricator/density"
import {
  type CssVars,
  FABRICATOR_PALETTE,
  FABRICATOR_TOKENS,
  PALETTE_LINKS,
  SURFACE_PALETTE_LINKS,
} from "@/registry/fabricator/foundation-tokens"
import { ICON_STYLE_SWITCH_CSS } from "@/registry/fabricator/icon-style"
import { LOADER_CSS, LOADER_ROOT_VARS } from "@/registry/fabricator/loader"
import { MOTION_CSS } from "@/registry/fabricator/motion"
import {
  RADIUS_BASE_CSS,
  RADIUS_SUPPORTS_CSS,
  RADIUS_SWITCH_CSS,
} from "@/registry/fabricator/radius"
import { SCROLL_FADE_CSS } from "@/registry/fabricator/scroll-fade"
import {
  getSpinnerVariables,
  SPINNER_VALUES,
} from "@/registry/fabricator/shared/lib/spinner-model"
import { strongInputEdgeCss } from "@/registry/fabricator/surface-tint"
import { THEME_SEEDS } from "@/registry/fabricator/theme"
import {
  CODE_WEIGHT,
  LEGACY_TYPE_ROLES,
  TYPE_STYLES,
} from "@/registry/fabricator/type-scale"
import { CAP_HEIGHT_FIT } from "@/registry/fabricator/typeface"

import { TAILWIND_CSS } from "./tailwind"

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

/**
 * `data-spinner="<pattern>"` on <html> or any element sets the pattern every
 * Spinner inside it draws. The first rule sets every variable to the default
 * pattern, so regions nest and an unknown name still draws a spinner; the
 * others change only what their pattern does.
 */
function getSpinnerSwitchCss(): CssObject {
  const orbit = getSpinnerVariables("orbit")
  return Object.fromEntries([
    [":root[data-spinner], [data-spinner]", orbit],
    ...SPINNER_VALUES.filter((name) => name !== "orbit").map((name) => [
      `:root[data-spinner="${name}"], [data-spinner="${name}"]`,
      Object.fromEntries(
        Object.entries(getSpinnerVariables(name)).filter(
          ([variable, value]) => orbit[variable] !== value
        )
      ),
    ]),
  ])
}

/**
 * The parts of a page with colours of their own (FabricatorScope). The palette
 * is declared on them again, because a token linked to a seed or a scheme
 * keeps the value it had where it was declared. An empty value follows the
 * page; `light` and `dark` say which, and a dark one has the `dark` class too.
 */
export const THEME_SCOPES = {
  light: "[data-theme-scope]",
  dark: '.dark [data-theme-scope=""]',
}

/** What `dark:` means: dark is on the page or around, and no light part is nearer. */
export const DARK_VARIANT =
  '&:where(.dark, .dark *):not(:where([data-theme-scope="light"], [data-theme-scope="light"] *))'

const TOKEN_REFERENCE = /var\(--([\w-]+)/g

/**
 * Every token a theme's colours decide, apart from the rest. They are the ones
 * that change in the dark and the ones built on those or on a seed. The seeds
 * stay out, so a part that only turns dark keeps the page's brand, and so do
 * the loader's, which `data-loader` declares.
 */
export function splitColorTokens() {
  const light: Record<string, string> = {
    ...FABRICATOR_FOUNDATIONS.cssVars.light,
    ...FABRICATOR_PALETTE.light,
    ...PALETTE_LINKS.light,
  }
  const dark: Record<string, string> = {
    ...FABRICATOR_FOUNDATIONS.cssVars.dark,
    ...FABRICATOR_PALETTE.dark,
    ...PALETTE_LINKS.dark,
  }
  const seeds = new Set<string>(THEME_SEEDS.map((name) => name.slice(2)))
  const colors = new Set([...seeds, ...Object.keys(dark)])
  let size: number
  do {
    size = colors.size
    for (const [name, value] of Object.entries(light)) {
      const isLinked = [...value.matchAll(TOKEN_REFERENCE)].some(([, token]) =>
        colors.has(token!)
      )
      if (isLinked && !(name in LOADER_ROOT_VARS)) colors.add(name)
    }
  } while (colors.size > size)
  const isColor = ([name]: [string, string]) =>
    colors.has(name) && !seeds.has(name)
  return {
    rest: Object.fromEntries(
      Object.entries(light).filter((token) => !isColor(token))
    ),
    light: Object.fromEntries(Object.entries(light).filter(isColor)),
    dark,
  }
}

export const FABRICATOR_FOUNDATIONS: { cssVars: CssVars; css: CssObject } = {
  cssVars: FABRICATOR_TOKENS,
  css: {
    "@layer base": {
      html: {
        ...TEXT_RENDERING,
        "font-synthesis": "style",
        // The typeface's size fit (typeface.ts).
        "font-size-adjust": "var(--font-fit, none)",
        "-webkit-tap-highlight-color": "transparent",
      },
      // Code stands as tall as the text around it, whatever mono draws it.
      ":where(code, kbd, samp, pre)": { "font-size-adjust": CAP_HEIGHT_FIT },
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
      // Use the nearest surface's overlay and the user's native hit width.
      // Standard scrollbar properties suppress WebKit pseudo-elements.
      "@media (pointer: fine)": {
        "*": {
          "--scrollbar-thumb": "rgb(var(--overlay) / 0.5)",
          "--scrollbar-track": "transparent",
          "scrollbar-width": "auto",
          "scrollbar-color": "var(--scrollbar-thumb) var(--scrollbar-track)",
        },
        "@supports not (scrollbar-color: auto)": {
          "::-webkit-scrollbar": {
            width: "var(--density-12)",
            height: "var(--density-12)",
          },
          "::-webkit-scrollbar-track, ::-webkit-scrollbar-corner": {
            background: "var(--scrollbar-track)",
          },
          "::-webkit-scrollbar-thumb": {
            "background-color": "var(--scrollbar-thumb)",
            border: "var(--density-2) solid transparent",
            "background-clip": "content-box",
            "border-radius": "var(--radius-full, 9999px)",
          },
        },
      },
      "@media (pointer: fine) and (prefers-contrast: more)": {
        "*": {
          "--scrollbar-thumb": "var(--foreground)",
          "--scrollbar-track": "var(--background)",
        },
      },
      // The system's Increase Contrast: fields draw their edge at 3:1.
      // `!important` in the base layer beats the project's own palette.
      "@media (prefers-contrast: more)": {
        [`:root, ${THEME_SCOPES.light}`]: {
          "--input": `${strongInputEdgeCss("light")} !important`,
        },
        [`.dark, ${THEME_SCOPES.dark}`]: {
          "--input": `${strongInputEdgeCss("dark")} !important`,
        },
      },
      // The system's Reduce Transparency: no surface blurs what is behind
      // it. The ones that leaned on the blur to be read turn solid in their
      // style maps.
      "@media (prefers-reduced-transparency: reduce)": {
        "[data-slot], [data-slot]::before, [data-slot] > span::before": {
          "-webkit-backdrop-filter": "none !important",
          "backdrop-filter": "none !important",
        },
      },
      // Forced colours (Windows contrast themes) drop every box-shadow, so
      // shadow rings, focus rings and tinted fills vanish. Draw edges with
      // outlines in system colours instead. `!important` in the base layer
      // beats the utilities components set (`outline-none`, their fills).
      "@media (forced-colors: active)": {
        "[data-slot=dialog-content], [data-slot=alert-dialog-content], [data-slot=sheet-content], [data-slot=drawer-content], [data-slot=popover-content], [data-slot=dropdown-menu-content], [data-slot=dropdown-menu-sub-content], [data-slot=context-menu-content], [data-slot=context-menu-sub-content], [data-slot=menubar-content], [data-slot=select-content], [data-slot=combobox-content], [data-slot=hover-card-content], [data-slot=tooltip-content], [data-slot=toast], [data-slot=toolbar], [data-slot=canvas-node]:not([data-variant=shape]), [data-slot=canvas-pill], [data-slot=canvas-controls], [data-slot=canvas-edge-label], [data-slot=canvas-issues], [data-slot=canvas-library], [data-slot=canvas-library-open], [data-slot=canvas-minimap] > *, [data-slot=canvas-node-toolbar], [data-slot=canvas-outline], [data-slot=canvas-pin], [data-slot=canvas-proposal-bar], [data-slot=canvas-reason], [data-slot=canvas-tool-options]":
          { outline: "1px solid CanvasText !important" },
        "[data-slot=button], [data-slot=toggle], [data-slot=tabs-trigger]": {
          outline: "1px solid ButtonText !important",
          "outline-offset": "-1px !important",
        },
        // A loading button hides its label with a clear text fill, which
        // forced colours would paint over.
        "[data-loading]:has(> [data-slot=button-spinner])": {
          "forced-color-adjust": "none !important",
          "background-color": "ButtonFace !important",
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
      // The squircle for every element (radius.ts).
      ...RADIUS_BASE_CSS,
    },
    // Radius sizes (data-radius), then the squircle scale where the browser draws
    // `corner-shape`.
    ...RADIUS_SWITCH_CSS,
    ...RADIUS_SUPPORTS_CSS,
    // Speeds (data-motion) and the motion utilities (motion-popup, …).
    ...MOTION_CSS,
    // Densities (data-density) and the density-* utilities.
    ...DENSITY_CSS,
    // The text styles as one utility each (type-h1 … type-xs), and the old
    // role names for installed code.
    ...Object.fromEntries(
      [...TYPE_STYLES, ...Object.keys(LEGACY_TYPE_ROLES)].map((style) => [
        `@utility type-${style}`,
        {
          "font-size": `var(--type-${style}-size)`,
          "line-height": `var(--type-${style}-leading)`,
          "letter-spacing": `var(--type-${style}-tracking)`,
        },
      ])
    ),
    // Everything code people read or write is set in (CODE_SCALE), beside
    // `font-mono`: Syntax Highlight, Code Editor, File Diff and any other
    // block look the same because they share this one rule. It takes nothing
    // from the text around it, and its line is a whole number of pixels, so
    // Code Editor's two layers stay on each other. It drops the size fit, on
    // the code elements inside it too: React Native has none, so 15px here
    // is 15pt there.
    "@utility type-code": {
      "font-size": "var(--type-code-size)",
      "font-size-adjust": "none",
      "font-weight": String(CODE_WEIGHT),
      "letter-spacing": "0em",
      "line-height": "round(calc(var(--type-code-leading) * 1em), 1px)",
      "tab-size": "2",
      "& :where(code, kbd, samp, pre)": { "font-size-adjust": "none" },
    },
    // The same fit for code outside a code element, beside `font-mono`.
    "@utility code-fit": { "font-size-adjust": CAP_HEIGHT_FIT },
    // Loaders (data-loader), the loader-* utilities and the blueprint sweep.
    ...LOADER_CSS,
    // The spinner's pattern (data-spinner).
    ...getSpinnerSwitchCss(),
    // The icons' style (data-icon-style).
    ...ICON_STYLE_SWITCH_CSS,
    // Eased scroll fades (scroll-fade-*, scroll-fade-inset-*, sticky-fade-*).
    ...TAILWIND_CSS,
    ...SCROLL_FADE_CSS,
    // An indeterminate Progress: a segment sweeps from before the track's
    // start to past its end. The track is an inline-size container, so cqi is
    // its width; --progress-sweep is -1 in right-to-left text.
    "@keyframes fabricator-progress-sweep": {
      from: { translate: "calc(-100% * var(--progress-sweep, 1)) 0" },
      to: { translate: "calc(100cqi * var(--progress-sweep, 1)) 0" },
    },
    // A meter's fill: as wide as its track, pulled back by what is missing
    // (--meter-fill is the share, a percentage), so a new value slides on the
    // compositor instead of laying the bar out at every frame. The track clips
    // it, so it needs its own corners and overflow-hidden.
    "@utility meter-fill": {
      width: "100%",
      translate:
        "calc((var(--meter-fill, 0%) - 100%) * var(--meter-direction, 1)) 0",
      '&:where([dir="rtl"], [dir="rtl"] *)': { "--meter-direction": "-1" },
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
    // Weight on its own, so a child can reset it and a static family picks a
    // real cut. The optical size follows the font size (`font-optical-sizing`).
    "@utility weight-normal": {
      "font-weight": "400",
    },
    "@utility weight-medium": {
      "font-weight": FABRICATOR_PALETTE.theme["font-weight-medium"],
    },
    "@utility weight-semibold": {
      "font-weight": FABRICATOR_PALETTE.theme["font-weight-semibold"],
    },
    "@utility weight-bold": {
      "font-weight": "700",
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
  const tokens = splitColorTokens()
  return [
    "/* Generated from registry/fabricator/foundations.ts by scripts/build-registry.mts. Do not edit. */",
    `${light} {\n${vars(tokens.rest)}\n}`,
    `${light}, ${THEME_SCOPES.light} {\n${vars(tokens.light)}\n}`,
    `${dark}, .dark[data-theme-scope="dark"], ${THEME_SCOPES.dark} {\n${vars(tokens.dark)}\n}`,
    `@theme inline {\n${vars({ ...FABRICATOR_FOUNDATIONS.cssVars.theme, ...FABRICATOR_PALETTE.theme })}\n}`,
    serializeCss(FABRICATOR_FOUNDATIONS.css),
    "",
  ].join("\n\n")
}
