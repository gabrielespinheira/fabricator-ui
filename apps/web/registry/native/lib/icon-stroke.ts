// Icons pick their stroke from their size (Fabricator Icons' getAutoStrokeWidth).
// A lit, active or focused icon draws a quarter unit heavier than that pick.

import { createContext } from "react"
import { getAutoStrokeWidth } from "@fabricator-ui/icons-react-native"
import { useCSSVariable } from "uniwind"

import { parseNumber } from "@/registry/native/lib/motion-tokens"

// Shared by Card and Item, which can be installed independently.
export const CardListContext = createContext<"content" | "group" | null>(null)

/** How much heavier, in grid units, an emphasised icon draws. */
export const EMPHASIS_STROKE = 0.25

/** The stroke of an emphasised icon of `size` pixels. */
export function getEmphasisStroke(size: number) {
  return getAutoStrokeWidth(1.75, size) + EMPHASIS_STROKE
}

/**
 * The stroke for an icon at the `token` size (a control's 16px icon by
 * default): undefined at rest, so the icon picks it, heavier while
 * `isEmphasised`. Call it before any early return.
 */
export function useIconStroke(
  isEmphasised: boolean,
  token = "--density-icon-16"
) {
  const size = parseNumber(useCSSVariable(token), 16)
  return isEmphasised ? getEmphasisStroke(size) : undefined
}

/** A small mark's size and steady stroke, even inside a highlighted row. */
export function useMarkIcon() {
  const size = parseNumber(useCSSVariable("--density-icon-14"), 14)
  return { size, strokeWidth: getAutoStrokeWidth(1.75, size) }
}

/** A disclosure chevron shares the steady mark step. */
export const useChevronIcon = useMarkIcon
