// Sweep on the website: the still pictures it is made of, the stylesheet that
// stacks them in a view transition, and the keyframes each one plays. The
// browser photographs every layer once, so only the transition's own
// pseudo-elements move: WebKit applies an animation on a photographed element
// twice, and Firefox shows it late.

import type { PaletteHue } from "./palette-model"
import {
  drawSweepLight,
  drawSweepRim,
  getRgbHue,
  getSweepLight,
} from "./sweep-light"
import {
  getSweepDust,
  SWEEP_BOX,
  SWEEP_FRONT,
  type SweepPlan,
  type SweepPoint,
  type SweepSize,
} from "./sweep-model"

/** From the back to the front, over the old page and the new one. */
const LAYERS = ["glow", "light", "near", "far", "rim"] as const
type SweepLayer = (typeof LAYERS)[number]
type SweepLayers = Record<SweepLayer, HTMLElement>

const HALF = SWEEP_BOX / 2
/** The front's radius in the light's square. */
const FRONT = HALF * SWEEP_FRONT
/** Wider than any speck. A shadow is only as round as the dot that casts it. */
const DOT = 6

/**
 * The layers of the last sweep. They stay in the document, hidden: an app's
 * sweeps nearly always look the same, and where a stylesheet leans on `:has()`,
 * adding and removing elements restyles the whole page each time.
 */
let stage:
  { key: string; element: HTMLElement; layers: SweepLayers } | undefined

/** The hue and chroma of any colour CSS can write. */
function readHue(color: string): PaletteHue {
  const canvas = document.createElement("canvas")
  canvas.width = canvas.height = 1
  const context = canvas.getContext("2d", { willReadFrequently: true })
  if (!context) return { hue: 0, chroma: 0 }
  context.fillStyle = color
  context.fillRect(0, 0, 1, 1)
  const [red = 0, green = 0, blue = 0] = context.getImageData(0, 0, 1, 1).data
  return getRgbHue(red, green, blue)
}

function paint(size: number, pixels: Uint8ClampedArray<ArrayBuffer>) {
  const canvas = document.createElement("canvas")
  canvas.width = canvas.height = size
  canvas.getContext("2d")?.putImageData(new ImageData(pixels, size), 0, 0)
  return canvas
}

/** A whole sheet of dust in one element: every speck is a shadow of one dot. */
function createDust(
  size: SweepSize,
  sheet: "near" | "far",
  hues: PaletteHue[],
  isDark: boolean
) {
  const shadows = getSweepDust(size, { sheet, hues, isDark }).map((speck) => {
    const color = `oklch(${speck.lightness} ${speck.chroma} ${speck.hue} / ${speck.opacity})`
    return `${speck.x}px ${speck.y}px 0 ${(speck.size - DOT) / 2}px ${color}`
  })
  const layer = document.createElement("div")
  const dot = document.createElement("i")
  dot.style.cssText = `position: absolute; left: ${-DOT / 2}px; top: ${-DOT / 2}px; width: ${DOT}px; height: ${DOT}px; border-radius: 50%; box-shadow: ${shadows.join(", ")}`
  layer.append(dot)
  return layer
}

function createStage(size: SweepSize, hues: PaletteHue[], isDark: boolean) {
  const glow = getSweepLight(hues, { isDark, isGlow: true })
  const layers: SweepLayers = {
    glow: paint(128, drawSweepLight(glow, 128)),
    light: paint(224, drawSweepLight(getSweepLight(hues, { isDark }), 224)),
    near: createDust(size, "near", hues, isDark),
    far: createDust(size, "far", hues, isDark),
    rim: paint(128, drawSweepRim(glow, hues, size, 128)),
  }
  const element = document.createElement("div")
  element.dataset.slot = "sweep"
  element.setAttribute("aria-hidden", "true")
  for (const name of LAYERS) {
    const layer = layers[name]
    const isSquare = name === "glow" || name === "light"
    layer.dataset.slot = `sweep-${name}`
    layer.style.cssText = `position: fixed; left: 0; top: 0; ${
      isSquare
        ? `width: ${SWEEP_BOX}px; height: ${SWEEP_BOX}px;`
        : "width: 100%; height: 100%;"
    } max-width: none; margin: 0; overflow: hidden; pointer-events: none; z-index: 2147483000`
    element.append(layer)
  }
  return { element, layers }
}

/** Puts the layers on the page, to be photographed with the new one. */
function showSweepLayers({
  size,
  hues,
  isDark,
}: {
  size: SweepSize
  hues: PaletteHue[]
  isDark: boolean
}): SweepLayers {
  const key = JSON.stringify([size, hues, isDark])
  if (stage?.key !== key || !stage.element.isConnected) {
    stage?.element.remove()
    stage = { key, ...createStage(size, hues, isDark) }
    // Beside <body>: inside it, it could be a flex item or somebody's last child.
    document.documentElement.append(stage.element)
  }
  const { layers } = stage
  // The light of the last sweep may still be fading on the edges.
  for (const animation of layers.rim.getAnimations()) animation.cancel()
  for (const name of LAYERS) {
    layers[name].style.display = "block"
    layers[name].style.viewTransitionName = `sweep-${name}`
  }
  return layers
}

/** Takes the layers away; the light on the edges fades for `rest` milliseconds. */
function hideSweepLayers(layers: SweepLayers, rest: number) {
  for (const layer of Object.values(layers)) {
    // Without a name, a next sweep photographs what is left as part of the page.
    layer.style.viewTransitionName = "none"
    if (rest === 0 || layer !== layers.rim) layer.style.display = "none"
  }
  if (rest === 0) return
  const fade = layers.rim.animate([{ opacity: 1 }, { opacity: 0 }], {
    duration: rest,
    easing: "ease-in-out",
  })
  fade.onfinish = () => {
    layers.rim.style.display = "none"
  }
}

const ROOT = ":root[data-sweep]"
const group = (name: SweepLayer | "old" | "new") =>
  `::view-transition-group(sweep-${name})`
const pair = (name: SweepLayer | "new") =>
  `::view-transition-image-pair(sweep-${name})`
const picture = (name: SweepLayer) => `::view-transition-new(sweep-${name})`
const LEAVING = "::view-transition-old(sweep-old)"

/**
 * The page has one name before the change and another after it, so its two
 * pictures can move apart. An element with a name of its own in the app keeps
 * it, and plays its own animation.
 *
 * The new page is cut to a plain circle, and the light is at its thickest right
 * over the cut. A soft mask would look the same and cost far more: it is drawn
 * apart, by GPU programs that a browser compiles while its first sweep waits.
 */
function getSweepStyles() {
  const own = ["old", "new", ...LAYERS] as const
  return `
    ${ROOT}[data-sweep=old] { view-transition-name: sweep-old }
    ${ROOT}[data-sweep=new] { view-transition-name: sweep-new }
    ${own
      .flatMap((name) =>
        ["group", "image-pair", "old", "new"].map(
          (part) => `${ROOT}::view-transition-${part}(sweep-${name})`
        )
      )
      .join(", ")} { animation: none; mix-blend-mode: normal; isolation: auto }
    ${ROOT}${group("new")} {
      z-index: 1;
      overflow: clip;
      border-radius: 50%;
    }
    ${LAYERS.map((name, index) => `${ROOT}${group(name)} { z-index: ${index + 2} }`).join("\n")}
  `
}

/** Where the photographs start: under a phone's address bar, not at 0. */
function getSweepArea(root: HTMLElement, size: SweepSize) {
  const page = getComputedStyle(root, group("old"))
  const screen = new DOMMatrixReadOnly(
    getComputedStyle(root, group("rim")).transform
  )
  return {
    x: screen.e,
    y: screen.f,
    width: Number.parseFloat(page.width) || size.width,
    height: Number.parseFloat(page.height) || size.height,
  }
}

type SweepArea = ReturnType<typeof getSweepArea>

/**
 * Sets the new page inside its circle, to be scaled against it. The circle can
 * then stay one still clip, whatever size it is.
 */
function getSweepPlacement(origin: SweepPoint, area: SweepArea) {
  const x = origin.x + area.x
  const y = origin.y + area.y
  return `
    ${ROOT}${group("new")} {
      inset: 0 auto auto 0;
      width: ${FRONT * 2}px !important;
      height: ${FRONT * 2}px !important;
    }
    ${ROOT}${pair("new")} {
      inset: ${FRONT - y}px auto auto ${FRONT - x}px;
      width: ${area.width}px;
      height: ${area.height}px;
      transform-origin: ${x}px ${y}px;
    }
    ${ROOT}${LEAVING} { transform-origin: ${x}px ${y}px }
    ${ROOT}${pair("near")}, ${ROOT}${pair("far")} { transform-origin: ${origin.x}px ${origin.y}px }
  `
}

const scale = (x: number, y = x) => `scale(${x.toFixed(6)}, ${y.toFixed(6)})`

/** Every animation of a sweep: the part that moves, and its keyframes. */
function getSweepAnimations(
  plan: SweepPlan,
  area: SweepArea
): [part: string, keyframes: Keyframe[]][] {
  const { origin, front, wave, leaving, light, near, far, rim } = plan
  const getPlace = (half: number) =>
    `translate(${origin.x + area.x - half}px, ${origin.y + area.y - half}px)`
  const square = wave.map(({ at, x, y }) => ({
    offset: at,
    transform: `${getPlace(HALF)} ${scale(x, y)}`,
  }))
  const lit = light.map(({ at, opacity }) => ({ offset: at, opacity }))
  const getSheet = (sheet: SweepPlan["near"]) =>
    sheet.map(({ at, x, y, opacity }) => ({
      offset: at,
      transform: scale(x, y),
      opacity,
    }))
  return [
    [
      LEAVING,
      leaving.map((frame) => ({
        offset: frame.at,
        transform: scale(frame.scale),
      })),
    ],
    [
      group("new"),
      front.map(({ at, x, y, opacity }) => ({
        offset: at,
        transform: `${getPlace(FRONT)} ${scale(x, y)}`,
        opacity,
      })),
    ],
    [
      pair("new"),
      front.map(({ at, x, y, page }) => ({
        offset: at,
        transform: scale(page / x, page / y),
      })),
    ],
    [group("glow"), square],
    [picture("glow"), lit],
    [
      pair("glow"),
      light.map(({ at, glowTurn }) => ({
        offset: at,
        transform: `rotate(${glowTurn}deg)`,
      })),
    ],
    [group("light"), square],
    [picture("light"), lit],
    [
      pair("light"),
      light.map(({ at, turn }) => ({
        offset: at,
        transform: `rotate(${turn}deg)`,
      })),
    ],
    [pair("near"), getSheet(near)],
    [pair("far"), getSheet(far)],
    [picture("rim"), rim.map(({ at, opacity }) => ({ offset: at, opacity }))],
  ]
}

export {
  getSweepAnimations,
  getSweepArea,
  getSweepPlacement,
  getSweepStyles,
  hideSweepLayers,
  readHue,
  showSweepLayers,
  type SweepLayers,
}
