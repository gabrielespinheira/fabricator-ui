import { useResolveClassNames, useUniwind } from "uniwind"

import { type CanvasScheme } from "@/registry/fabricator/shared/lib/canvas-shades"
import { getPaletteMark } from "@/registry/fabricator/shared/lib/palette-model"
import { oklchToHex } from "@/registry/fabricator/surface-tint"

// Colours as values: SVG and shared values can't take a class.

/** The text colour a class sets in the theme in use. */
function useClassColor(className: string, fallback: string) {
  const { color } = useResolveClassNames(className)
  return typeof color === "string" ? color : fallback
}

function useCanvasScheme(): CanvasScheme {
  return useUniwind().theme === "dark" ? "dark" : "light"
}

const OKLCH = /^oklch\(\s*[\d.]+\s+([\d.]+)\s+([\d.]+)\s*\)$/
/** Dark enough for white words in light mode, light enough for black in dark. */
const NAME_LIGHTNESS = { light: 0.48, dark: 0.8 }

/** A tag in a palette colour, and the words that read on it. */
function useNameColor(color: string) {
  const scheme = useCanvasScheme()
  const [, chroma, hue] = OKLCH.exec(getPaletteMark(color)[scheme]) ?? []
  return {
    background: oklchToHex(
      NAME_LIGHTNESS[scheme],
      Number(chroma ?? 0),
      Number(hue ?? 0)
    ),
    text: scheme === "dark" ? "#000" : "#fff",
  }
}

export { useCanvasScheme, useClassColor, useNameColor }
