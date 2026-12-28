// The devices the hero previews its screen on, side by side. `viewport` is
// the CSS width the screen is laid out at before it is scaled into the frame,
// so the App Shell picks the layout that device really gets.
export const PREVIEW_DEVICES = [
  { id: "mac", label: "Mac", variant: "safari", viewport: 1280 },
  { id: "iphone", label: "iPhone", variant: "iphone", viewport: 402 },
] as const

// The hero's screen: an App Shell block, so each device shows its own layout.
export const HERO_SCREEN = { name: "saas-01", label: "Workspace" }

export type PreviewDevice = (typeof PREVIEW_DEVICES)[number]
export type PreviewDeviceId = PreviewDevice["id"]

export class UnknownPreviewDeviceError extends Error {
  constructor(id: string) {
    super(`No preview device called ${id}`)
    this.name = "UnknownPreviewDeviceError"
  }
}

export function getPreviewDevice(id: PreviewDeviceId): PreviewDevice {
  const device = PREVIEW_DEVICES.find((candidate) => candidate.id === id)
  if (!device) throw new UnknownPreviewDeviceError(id)
  return device
}
