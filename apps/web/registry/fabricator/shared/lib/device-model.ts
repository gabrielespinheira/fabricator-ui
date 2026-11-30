// Devices: the hardware the Device component draws, measured from the real
// thing. Every measure is a share of the body's width, so a device keeps its
// proportions at any size: the website writes them as container units
// (`cqw`) on the body, React Native multiplies them by the measured width.
// The windows (Safari, Chrome, Windows) have no hardware; their chrome is
// sized by the density in the style map.

const DEVICE_VARIANTS = [
  "safari",
  "chrome",
  "windows",
  "iphone",
  "ipad",
  "android",
] as const

type DeviceVariant = (typeof DEVICE_VARIANTS)[number]
type HandheldVariant = Extract<DeviceVariant, "iphone" | "ipad" | "android">

type CameraShape = "island" | "dot" | "hole"

// Which edge a button sits on: the left or right side, or the top edge.
type ButtonSide = "start" | "end" | "top"

type SideButton = {
  side: ButtonSide
  /** Where it starts along its edge, as a share of the edge's length. */
  offset: number
  /** Its length, as a share of the edge's length. */
  length: number
}

type HandheldSpec = {
  /** The body's width over its height. */
  aspectRatio: number
  /** The body's corner. */
  radius: number
  /** The black border between the body's edge and the screen. */
  bezel: number
  /** How far the buttons stand out from the body. */
  buttonDepth: number
  /** Centred on the width; `top` from the body's top edge. */
  camera: { shape: CameraShape; width: number; height: number; top: number }
  /**
   * Over the top of the screen: `text` is the clock's type size, `inset`
   * its distance from the screen's sides, `gap` the room left in the middle
   * for the camera (iPhone centres the clock and the glyphs in the ears
   * either side of the island).
   */
  statusBar: { height: number; text: number; inset: number; gap: number }
  /** The bar at the foot of the screen; `bottom` from the screen's edge. */
  homeIndicator: { width: number; height: number; bottom: number }
  /** What content keeps clear of at the foot of the screen. */
  insetBottom: number
  buttons: readonly SideButton[]
}

// iPhone 17 Pro: a 71.5 × 149.6 mm body around a 402 × 874 pt screen with
// 55 pt corners, so a point is 0.932 / 402 of the body's width. The Dynamic
// Island is 125 × 37 pt, 11 pt from the screen's top; the home indicator
// 140 × 5 pt, 8 pt from its foot. Action button and volume on the left,
// the side button and Camera Control on the right.
const IPHONE: HandheldSpec = {
  aspectRatio: 0.478,
  radius: 0.162,
  bezel: 0.034,
  buttonDepth: 0.009,
  camera: { shape: "island", width: 0.29, height: 0.086, top: 0.06 },
  statusBar: { height: 0.125, text: 0.0395, inset: 0.03, gap: 0.33 },
  homeIndicator: { width: 0.325, height: 0.012, bottom: 0.019 },
  insetBottom: 0.079,
  buttons: [
    { side: "start", offset: 0.185, length: 0.045 },
    { side: "start", offset: 0.265, length: 0.07 },
    { side: "start", offset: 0.355, length: 0.07 },
    { side: "end", offset: 0.285, length: 0.105 },
    { side: "end", offset: 0.55, length: 0.07 },
  ],
}

// iPad Pro 11-inch (M4) on its side, the way it is made to be held: a
// 249.7 × 177.5 mm body, an 8.5 mm bezel, 18 pt screen corners and the
// front camera in the middle of the top bezel. The top button sits at the
// left end of the top edge and the volume buttons at its right end.
const IPAD: HandheldSpec = {
  aspectRatio: 1.4068,
  radius: 0.048,
  bezel: 0.034,
  buttonDepth: 0.004,
  camera: { shape: "dot", width: 0.0095, height: 0.0095, top: 0.0123 },
  statusBar: { height: 0.022, text: 0.0115, inset: 0.024, gap: 0 },
  homeIndicator: { width: 0.17, height: 0.0045, bottom: 0.007 },
  insetBottom: 0.0154,
  buttons: [
    { side: "top", offset: 0.08, length: 0.05 },
    { side: "top", offset: 0.78, length: 0.05 },
    { side: "top", offset: 0.84, length: 0.05 },
  ],
}

// Pixel 10 Pro: a 72 × 152.8 mm body, even bezels, a punch-hole camera
// centred on the status bar's middle line, level with the clock and the
// glyphs either side of it, and the gesture bar at the foot. Power above the
// volume rocker, both on the right.
const ANDROID: HandheldSpec = {
  aspectRatio: 0.4712,
  radius: 0.15,
  bezel: 0.036,
  buttonDepth: 0.009,
  camera: { shape: "hole", width: 0.04, height: 0.04, top: 0.0735 },
  statusBar: { height: 0.115, text: 0.034, inset: 0.07, gap: 0 },
  homeIndicator: { width: 0.26, height: 0.01, bottom: 0.02 },
  insetBottom: 0.06,
  buttons: [
    { side: "end", offset: 0.23, length: 0.075 },
    { side: "end", offset: 0.335, length: 0.13 },
  ],
}

const HANDHELD_SPECS: Record<HandheldVariant, HandheldSpec> = {
  iphone: IPHONE,
  ipad: IPAD,
  android: ANDROID,
}

function isHandheldVariant(variant: DeviceVariant): variant is HandheldVariant {
  return variant in HANDHELD_SPECS
}

function getHandheldSpec(variant: HandheldVariant) {
  return HANDHELD_SPECS[variant]
}

// The windows' chrome is real size from this width, the width most
// screenshots are taken at. Half-size chrome suits compact frames, and
// below 96px it scales further so the controls still fit.
const WINDOW_REFERENCE_WIDTH = 1280
const WINDOW_MIN_SCALE = 0.5
const WINDOW_COMPACT_REFERENCE_WIDTH = 192
// Narrower than a tablet (the web's `@md` container query, 28rem), a
// window drops its history, sharing and tab buttons and keeps the address.
const WINDOW_ACTIONS_MIN_WIDTH = 448

/**
 * How large a window's chrome draws for a window `width` wide: 1 at the
 * reference width and up, in step with it below. The compact reference
 * caps the scale in very narrow frames. The website uses the same
 * calculation in CSS (`--device-px`).
 */
function getWindowScale(width: number) {
  return Math.min(
    1,
    Math.max(WINDOW_MIN_SCALE, width / WINDOW_REFERENCE_WIDTH),
    width / WINDOW_COMPACT_REFERENCE_WIDTH
  )
}

// Shares to a length: points on React Native, container units on the web.
function scale(share: number, width: number) {
  return share * width
}

/** A handheld's measures in points for a body `width` points wide. */
function getHandheldGeometry(variant: HandheldVariant, width: number) {
  const spec = getHandheldSpec(variant)
  const size = (share: number) => scale(share, width)
  return {
    width,
    height: width / spec.aspectRatio,
    radius: size(spec.radius),
    bezel: size(spec.bezel),
    screenRadius: size(spec.radius - spec.bezel),
    buttonDepth: size(spec.buttonDepth),
    camera: {
      shape: spec.camera.shape,
      width: size(spec.camera.width),
      height: size(spec.camera.height),
      top: size(spec.camera.top),
    },
    statusBar: {
      height: size(spec.statusBar.height),
      text: size(spec.statusBar.text),
      inset: size(spec.statusBar.inset),
      gap: size(spec.statusBar.gap),
    },
    homeIndicator: {
      width: size(spec.homeIndicator.width),
      height: size(spec.homeIndicator.height),
      bottom: size(spec.homeIndicator.bottom),
    },
    insetTop: size(spec.statusBar.height),
    insetBottom: size(spec.insetBottom),
    buttons: spec.buttons,
  }
}

// Four decimals of a container unit is a hundredth of a pixel on a 4K
// screen; more is floating point noise in the stylesheet.
function toContainerUnits(share: number) {
  return `${Math.round(share * 100 * 10_000) / 10_000}cqw`
}

type DeviceStyle = Partial<Record<`--device-${string}`, string>>

/**
 * A handheld's measures as CSS variables in container units, for the body
 * to read in the style map. Windows have none.
 */
function getDeviceStyle(variant: DeviceVariant): DeviceStyle {
  if (!isHandheldVariant(variant)) return {}
  const spec = getHandheldSpec(variant)
  return {
    "--device-aspect": `${spec.aspectRatio}`,
    "--device-radius": toContainerUnits(spec.radius),
    "--device-bezel": toContainerUnits(spec.bezel),
    "--device-screen-radius": toContainerUnits(spec.radius - spec.bezel),
    "--device-button-depth": toContainerUnits(spec.buttonDepth),
    "--device-camera-width": toContainerUnits(spec.camera.width),
    "--device-camera-height": toContainerUnits(spec.camera.height),
    "--device-camera-top": toContainerUnits(spec.camera.top),
    "--device-status-height": toContainerUnits(spec.statusBar.height),
    "--device-status-text": toContainerUnits(spec.statusBar.text),
    "--device-status-inset": toContainerUnits(spec.statusBar.inset),
    "--device-status-gap": toContainerUnits(spec.statusBar.gap),
    "--device-indicator-width": toContainerUnits(spec.homeIndicator.width),
    "--device-indicator-height": toContainerUnits(spec.homeIndicator.height),
    "--device-indicator-bottom": toContainerUnits(spec.homeIndicator.bottom),
    "--device-inset-top": toContainerUnits(spec.statusBar.height),
    "--device-inset-bottom": toContainerUnits(spec.insetBottom),
  }
}

/** Where a side button sits along its edge, in percent, for inline styles. */
function getButtonStyle(button: SideButton): DeviceStyle {
  return {
    "--device-button-offset": `${button.offset * 100}%`,
    "--device-button-length": `${button.length * 100}%`,
  }
}

/** A browser tab: its page's title, address and favicon. */
type DeviceTab<TIcon = unknown> = {
  value: string
  title: string
  url?: string
  icon?: TIcon
}

/** The open tab: the one whose value matches, or the first. */
function getOpenTab<TTab extends { value: string }>(
  tabs: readonly TTab[],
  value: string | undefined
): TTab | undefined {
  return tabs.find((tab) => tab.value === value) ?? tabs[0]
}

// Arrow keys move along the tab strip and wrap; Home and End jump to its
// ends, as WAI-ARIA's tabs pattern has them.
const TAB_KEY_TARGETS: Record<string, (index: number, last: number) => number> =
  {
    ArrowLeft: (index, last) => (index === 0 ? last : index - 1),
    ArrowRight: (index, last) => (index === last ? 0 : index + 1),
    Home: () => 0,
    End: (_, last) => last,
  }

/** The tab a key moves to from `index`, or undefined for any other key. */
function getTabTargetIndex(key: string, index: number, count: number) {
  const getTarget = TAB_KEY_TARGETS[key]
  if (!getTarget || count === 0) return undefined
  return getTarget(index, count - 1)
}

/**
 * An address as a browser's toolbar shows it: no scheme and no `www.`, the
 * host apart from the rest so it can stand out. Blank reads as none.
 */
function getDeviceAddress(url: string | undefined) {
  const trimmed = url?.trim()
  if (!trimmed) return undefined
  const bare = trimmed
    .replace(/^[a-z][a-z\d+.-]*:\/\//i, "")
    .replace(/^www\./i, "")
  const pathStart = bare.search(/[/?#]/)
  const host = pathStart === -1 ? bare : bare.slice(0, pathStart)
  const rest = pathStart === -1 ? "" : bare.slice(pathStart)
  return { host, path: rest === "/" ? "" : rest }
}

// Status bar glyphs, in their own view boxes, drawn in the text colour.
// Apple's (iPhone and iPad): signal bars, a Wi-Fi fan of three bands and a
// battery with its cap; Android's: a signal triangle, a solid Wi-Fi wedge
// and a battery pill.
const DEVICE_GLYPHS = {
  appleSignal: {
    viewBox: "0 0 18 12",
    bars: [
      { x: 0, y: 7.5, width: 3, height: 4.5 },
      { x: 5, y: 5.5, width: 3, height: 6.5 },
      { x: 10, y: 3, width: 3, height: 9 },
      { x: 15, y: 0, width: 3, height: 12 },
    ],
  },
  appleWifi: {
    viewBox: "0 0 16 12",
    paths: [
      "M8 11.5 5.88 9.38A3 3 0 0 1 10.12 9.38Z",
      "M4.82 8.32A4.5 4.5 0 0 1 11.18 8.32L12.95 6.55A7 7 0 0 0 3.05 6.55Z",
      "M1.99 5.49A8.5 8.5 0 0 1 14.01 5.49L15.78 3.72A11 11 0 0 0 .22 3.72Z",
    ],
  },
  appleBattery: {
    viewBox: "0 0 27 13",
    shell: { x: 0.5, y: 0.5, width: 23, height: 12, radius: 3.8 },
    level: { x: 2, y: 2, width: 20, height: 9, radius: 2.4 },
    cap: { x: 24.75, y: 4.25, width: 1.75, height: 4.5, radius: 0.9 },
  },
  androidSignal: { viewBox: "0 0 14 14", path: "M13 1V13H1Z" },
  androidWifi: {
    viewBox: "0 0 14 13",
    path: "M7 12.5.57 4.84A10 10 0 0 1 13.43 4.84Z",
  },
  androidBattery: {
    viewBox: "0 0 22 12",
    shell: { x: 0.5, y: 1.5, width: 18.5, height: 9, radius: 2.5 },
    level: { x: 0.5, y: 1.5, width: 15, height: 9, radius: 2.5 },
    cap: { x: 19.75, y: 4.25, width: 1.5, height: 3.5, radius: 0.6 },
  },
  // Windows 11's caption buttons, drawn on a 10-unit grid in 1-unit lines.
  windowsMinimize: { viewBox: "0 0 10 10", path: "M0 5.5H10" },
  windowsMaximize: {
    viewBox: "0 0 10 10",
    path: "M2 .5H8A1.5 1.5 0 0 1 9.5 2V8A1.5 1.5 0 0 1 8 9.5H2A1.5 1.5 0 0 1 .5 8V2A1.5 1.5 0 0 1 2 .5Z",
  },
  windowsClose: { viewBox: "0 0 10 10", path: "M.5.5 9.5 9.5M9.5.5.5 9.5" },
} as const

export {
  DEVICE_GLYPHS,
  DEVICE_VARIANTS,
  getButtonStyle,
  getDeviceAddress,
  getDeviceStyle,
  getHandheldGeometry,
  getHandheldSpec,
  getOpenTab,
  getTabTargetIndex,
  getWindowScale,
  isHandheldVariant,
  WINDOW_ACTIONS_MIN_WIDTH,
  WINDOW_MIN_SCALE,
  WINDOW_REFERENCE_WIDTH,
}
export type {
  ButtonSide,
  CameraShape,
  DeviceStyle,
  DeviceTab,
  DeviceVariant,
  HandheldSpec,
  HandheldVariant,
  SideButton,
}
