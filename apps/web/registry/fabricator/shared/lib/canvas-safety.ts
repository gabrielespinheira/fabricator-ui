// What a canvas takes from a stranger. A file, a paste, another person or an
// agent can hold anything, so an address or a colour goes through these
// before it's read into the graph, and again before it's drawn.

import { parseColor } from "./color-model"
import { isPaletteColorName, isPaletteRole } from "./palette-model"

/** The most an image may weigh inside the document, in bytes. */
const LARGEST_INLINE_IMAGE = 1024 * 1024

const INLINE_IMAGE = /^data:image\/[a-z0-9.+-]+(;[a-z0-9=-]+)*,/i

function hasProtocol(value: string, protocols: readonly string[]) {
  try {
    return protocols.includes(new URL(value).protocol)
  } catch {
    return false
  }
}

function isInlineImage(value: unknown): value is string {
  return typeof value === "string" && INLINE_IMAGE.test(value)
}

/** What a `data:` URL weighs once decoded, near enough. */
function getInlineSize(url: string) {
  const { length } = url.slice(url.indexOf(",") + 1)
  return /;base64,/i.test(url.slice(0, 100)) ? (length * 3) / 4 : length
}

/** An image's address when it can be drawn: `https:`, `blob:` or a small inline one. */
function getSafeImage(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined
  if (isInlineImage(value))
    return getInlineSize(value) <= LARGEST_INLINE_IMAGE ? value : undefined
  return hasProtocol(value, ["https:", "blob:"]) ? value : undefined
}

/** Why an image can't be drawn, for the list of what a file left out. */
function getImageProblem(value: unknown): string | null {
  if (value === undefined || value === "" || getSafeImage(value)) return null
  return isInlineImage(value)
    ? "The image is over 1 MB."
    : "The image isn't at an https address."
}

/** An address when following it is safe: the web, or an email or phone app. */
function getSafeLink(value: unknown): string | undefined {
  return typeof value === "string" &&
    hasProtocol(value, ["https:", "http:", "mailto:", "tel:"])
    ? value
    : undefined
}

/** A colour's palette name, or its CSS when it reads as one. */
function getSafeColor(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined
  return isPaletteColorName(value) || isPaletteRole(value) || parseColor(value)
    ? value
    : undefined
}

export {
  getImageProblem,
  getInlineSize,
  getSafeColor,
  getSafeImage,
  getSafeLink,
  isInlineImage,
  LARGEST_INLINE_IMAGE,
}
