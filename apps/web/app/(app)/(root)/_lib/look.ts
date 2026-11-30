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

// The devices the hero previews a screen on, one at a time. `viewport` is
// the CSS width the screen is laid out at before it is scaled into the frame,
// so the App Shell picks the layout that device really gets.
export const PREVIEW_DEVICES = [
  { id: "mac", label: "Mac", variant: "safari", viewport: 1280 },
  { id: "chrome", label: "Chrome", variant: "chrome", viewport: 1280 },
  { id: "windows", label: "Windows", variant: "windows", viewport: 1280 },
  { id: "ipad", label: "iPad", variant: "ipad", viewport: 1180 },
  { id: "iphone", label: "iPhone", variant: "iphone", viewport: 402 },
  { id: "android", label: "Android", variant: "android", viewport: 412 },
] as const

export type PreviewDevice = (typeof PREVIEW_DEVICES)[number]
export type PreviewDeviceId = PreviewDevice["id"]

export class UnknownPreviewDeviceError extends Error {
  constructor(id: string) {
    super(`No preview device called ${id}`)
    this.name = "UnknownPreviewDeviceError"
  }
}

export function isPreviewDeviceId(value: unknown): value is PreviewDeviceId {
  return PREVIEW_DEVICES.some((device) => device.id === value)
}

export function getPreviewDevice(id: PreviewDeviceId): PreviewDevice {
  const device = PREVIEW_DEVICES.find((candidate) => candidate.id === id)
  if (!device) throw new UnknownPreviewDeviceError(id)
  return device
}
