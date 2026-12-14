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

/**
 * A toolbar glyph on a 20-unit grid: `stroke` paths drawn in round lines
 * `weight` units wide, `fill` paths solid, both in the text colour. The
 * lines are in grid units, so they scale with the chrome.
 */
type BrowserGlyph = {
  weight: number
  stroke: readonly string[]
  fill?: readonly string[]
}

// Safari's glyphs follow SF Symbols at regular weight: thin even lines,
// round ends, generous corners. Chrome's follow Material Symbols: a heavier
// line and squarer shapes. Drawn here so a window reads as the browser in
// every icon library, and so the website and React Native draw the same
// picture.
const SAFARI_WEIGHT = 1.5
const CHROME_WEIGHT = 1.7

const BROWSER_GLYPHS = {
  safariSidebar: {
    weight: SAFARI_WEIGHT,
    stroke: [
      "M5.25 4.25h9.5a2.5 2.5 0 0 1 2.5 2.5v6.5a2.5 2.5 0 0 1-2.5 2.5h-9.5a2.5 2.5 0 0 1-2.5-2.5v-6.5a2.5 2.5 0 0 1 2.5-2.5Z",
      "M8 4.25v11.5",
      "M4.75 7.25h1M4.75 9.5h1",
    ],
  },
  safariBack: { weight: SAFARI_WEIGHT, stroke: ["M12 4 6 10l6 6"] },
  safariForward: { weight: SAFARI_WEIGHT, stroke: ["M8 4l6 6-6 6"] },
  safariShare: {
    weight: SAFARI_WEIGHT,
    stroke: [
      "M10 2.75v9",
      "M7 5.75l3-3 3 3",
      "M7.25 8.25H6a1.75 1.75 0 0 0-1.75 1.75v5.5A1.75 1.75 0 0 0 6 17.25h8a1.75 1.75 0 0 0 1.75-1.75V10A1.75 1.75 0 0 0 14 8.25h-1.25",
    ],
  },
  safariNewTab: { weight: SAFARI_WEIGHT, stroke: ["M10 4v12M4 10h12"] },
  safariTabOverview: {
    weight: SAFARI_WEIGHT,
    stroke: [
      "M5 7h6.75a2 2 0 0 1 2 2v6.25a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2Z",
      "M6.25 4.75a2 2 0 0 1 2-2H15a2 2 0 0 1 2 2V11.5a2 2 0 0 1-2 2",
    ],
  },
  safariLock: {
    weight: SAFARI_WEIGHT,
    stroke: ["M7 9V6.75a3 3 0 0 1 6 0V9"],
    fill: [
      "M5.75 8.5h8.5a1.5 1.5 0 0 1 1.5 1.5v5.75a1.5 1.5 0 0 1-1.5 1.5h-8.5a1.5 1.5 0 0 1-1.5-1.5V10a1.5 1.5 0 0 1 1.5-1.5Z",
    ],
  },
  safariClose: {
    weight: SAFARI_WEIGHT,
    stroke: ["M6.5 6.5l7 7M13.5 6.5l-7 7"],
  },
  safariReload: {
    weight: SAFARI_WEIGHT,
    stroke: ["M10 4.5a5.5 5.5 0 1 0 5.5 5.5", "M8.25 2.5l2 2-2 2"],
  },
  chromeBack: {
    weight: CHROME_WEIGHT,
    stroke: ["M16 10H4.5", "M9.5 5l-5 5 5 5"],
  },
  chromeForward: {
    weight: CHROME_WEIGHT,
    stroke: ["M4 10h11.5", "M10.5 5l5 5-5 5"],
  },
  chromeReload: {
    weight: CHROME_WEIGHT,
    stroke: ["M15.5 10a5.5 5.5 0 1 1-1.61-3.89", "M14.25 2.75v3.75H10.5"],
  },
  chromeTune: {
    weight: CHROME_WEIGHT,
    stroke: [
      "M3.5 7H11M15 7h1.5M3.5 13H5M9 13h7.5",
      "M15 7a2 2 0 1 1-4 0 2 2 0 0 1 4 0ZM9 13a2 2 0 1 1-4 0 2 2 0 0 1 4 0Z",
    ],
  },
  chromeStar: {
    weight: CHROME_WEIGHT,
    stroke: [
      "M10 3.4l1.94 4.53 4.91.45-3.71 3.24 1.09 4.8L10 13.9l-4.23 2.52 1.09-4.8-3.71-3.24 4.91-.45Z",
    ],
  },
  chromeMenu: {
    weight: CHROME_WEIGHT,
    stroke: [],
    fill: [
      "M11.5 4.5a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0ZM11.5 10a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0ZM11.5 15.5a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0Z",
    ],
  },
  chromeNewTab: { weight: CHROME_WEIGHT, stroke: ["M10 4.5v11M4.5 10h11"] },
  chromeClose: {
    weight: CHROME_WEIGHT,
    stroke: ["M5.5 5.5l9 9M14.5 5.5l-9 9"],
  },
  // A page with no favicon of its own, as both browsers draw it.
  globe: {
    weight: SAFARI_WEIGHT,
    stroke: [
      "M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0Z",
      "M3 10h14",
      "M10 3c-1.9 1.9-2.75 4.3-2.75 7s.85 5.1 2.75 7c1.9-1.9 2.75-4.3 2.75-7S11.9 4.9 10 3Z",
    ],
  },
  // A Windows app's icon: a window with its title bar.
  windowsApp: {
    weight: SAFARI_WEIGHT,
    stroke: [
      "M4.75 3.75h10.5a2 2 0 0 1 2 2v8.5a2 2 0 0 1-2 2H4.75a2 2 0 0 1-2-2v-8.5a2 2 0 0 1 2-2Z",
      "M2.75 7.5h14.5",
    ],
  },
} as const satisfies Record<string, BrowserGlyph>

type BrowserGlyphName = keyof typeof BROWSER_GLYPHS

/**
 * macOS's close, minimise and zoom buttons on a 12-unit cell, 8 units
 * apart: each a disc in its colour with a half-unit rim a shade darker, as
 * the system draws them, and the mark it shows while the pointer is over
 * the group, as a line (`stroke`) or a solid shape (`fill`) in `ink`. The
 * same colours in both themes; the website and React Native draw the same
 * picture.
 */
type TrafficLight = {
  name: "close" | "minimize" | "zoom"
  fill: string
  rim: string
  ink: string
  stroke?: string
  shape?: string
}

const TRAFFIC_LIGHT_SIZE = 12
const TRAFFIC_LIGHT_GAP = 8
const TRAFFIC_LIGHT_RIM = 0.5

const TRAFFIC_LIGHTS = [
  {
    name: "close",
    fill: "#ff5f57",
    rim: "#e0443e",
    ink: "#4d0000",
    stroke: "M3.9 3.9l4.2 4.2M8.1 3.9 3.9 8.1",
  },
  {
    name: "minimize",
    fill: "#febc2e",
    rim: "#dea123",
    ink: "#995700",
    stroke: "M3.2 6h5.6",
  },
  {
    name: "zoom",
    fill: "#28c840",
    rim: "#1aab29",
    ink: "#006500",
    shape: "M3.5 3.5h4.1L3.5 7.6ZM8.5 8.5H4.4l4.1-4.1Z",
  },
] as const satisfies readonly TrafficLight[]

export {
  BROWSER_GLYPHS,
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
  TRAFFIC_LIGHT_GAP,
  TRAFFIC_LIGHT_RIM,
  TRAFFIC_LIGHT_SIZE,
  TRAFFIC_LIGHTS,
  WINDOW_ACTIONS_MIN_WIDTH,
  WINDOW_MIN_SCALE,
  WINDOW_REFERENCE_WIDTH,
}
export type {
  BrowserGlyph,
  BrowserGlyphName,
  TrafficLight,
  ButtonSide,
  CameraShape,
  DeviceStyle,
  DeviceTab,
  DeviceVariant,
  HandheldSpec,
  HandheldVariant,
  SideButton,
}
