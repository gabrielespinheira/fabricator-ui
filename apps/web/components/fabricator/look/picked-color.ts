import {
  normalizeRoleColor,
  type RoleColor,
} from "@/registry/fabricator/color-roles"

export class InvalidPickedColorError extends Error {
  constructor(color: string) {
    super(`The colour picker sent a colour that isn't oklch(): ${color}`)
    this.name = "InvalidPickedColorError"
  }
}

// The picker reports OKLCH as `oklch(62.1% 0.180 260.0)`, lightness in percent.
const PICKER_OKLCH = /^oklch\(([\d.]+)%? ([\d.]+) ([\d.]+)(?: \/ [\d.]+%?)?\)$/

/**
 * The primary role from any picked colour: its hue, and as much of its chroma
 * as the role holds with every token in sRGB. The role sets lightness itself,
 * so a pick only chooses the hue and how strong it is.
 */
export function getPrimaryFromPicker(oklch: string): RoleColor {
  const match = oklch.match(PICKER_OKLCH)
  if (!match) throw new InvalidPickedColorError(oklch)
  const chroma = Number(match[2])
  const hue = Number(match[3])
  return normalizeRoleColor("primary", { hue, chroma })
}
