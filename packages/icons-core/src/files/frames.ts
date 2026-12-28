import type { FileHue } from "./palette"
import { type Box, fill, GAP, join, type Shape } from "./shape"

export type FileDrawing = {
  hue: FileHue
  /** What faces you, at full strength. */
  front: Shape
  /** What sits behind it, in the same hue at BACK_OPACITY. */
  back?: Shape
  /** A gray modifier in the lower right corner: configuration, lock… */
  badge?: Shape
}

export const BACK_OPACITY = 0.45

const BADGE: Box = [13.2, 13.2, 10.6, 10.6]
const BASE: Box = [0.4, 0.4, 19.6, 19.6]
const MARK: Box = [10.4, 10.4, 13.2, 13.2]

function clear(shape: Shape | undefined, badge: Shape) {
  // Growing past the gap and back closes the crevices in a badge's outline.
  return shape?.cut(
    badge
      .filled()
      .grow(GAP + 1.6)
      .grow(-1.6)
  )
}

/** The same file with a badge: the base moves up and left to make room. */
export function withBadge(
  { hue, front, back }: FileDrawing,
  badge: Shape
): FileDrawing {
  const whole = back ? front.add(back) : front
  const from = whole.bounds
  const scale = Math.min(BASE[2] / from.width, BASE[3] / from.height)
  const place = (shape: Shape) =>
    shape.transform(
      scale,
      0,
      0,
      scale,
      BASE[0] + BASE[2] / 2 - (from.x + from.width / 2) * scale,
      BASE[1] + BASE[3] / 2 - (from.y + from.height / 2) * scale
    )
  const placed = badge.fit(BADGE)
  return {
    hue,
    front: clear(place(front), placed)!,
    ...(back && { back: clear(place(back), placed)! }),
    badge: placed,
  }
}

const folder = {
  back: fill(
    "M1.75 6.919c0-2.883 1.491-4.253 4.243-4.254h1.468c1.096 0 1.853 0.362 2.5 1.151l1.074 1.294c0.395 0.471 0.899 0.691 1.612 0.691h5.36c2.73 0 4.1 1.25 4.221 3.628H1.75Z"
  ),
  front: fill(
    "M1.75 10.997h20.5v6.051c0 2.883-1.491 4.286-4.243 4.287H5.993c-2.752 0-4.243-1.403-4.243-4.287Z"
  ),
}
const openFolder = {
  back: fill(
    "M2.07 17.723V5.893C2.07 4.146 3.157 3.016 4.894 3.016h2.685c0.821 0 1.513 0.362 1.993 1.023l0.48 0.661c0.437 0.618 1.087 0.98 1.876 0.98h4.902c1.567 0 2.504 0.927 2.504 2.398H8.922c-1.833 0-3.208 0.895-3.943 2.558L2.07 17.723Z"
  ),
  front: fill(
    "M4.382 20.984a1.3 1.3 0 0 1-1.183-1.844l3.187-7.012c0.469-1.034 1.236-1.577 2.366-1.577H19.761c1.492 0 2.345 1.151 1.96 2.589l-1.588 5.84c-0.362 1.332-1.194 2.004-2.579 2.004Z"
  ),
}

export const plainFolder: FileDrawing = { hue: "gray", ...folder }
export const plainOpenFolder: FileDrawing = { hue: "gray", ...openFolder }

/** A named folder: the mark faces you, so the whole folder is what's behind. */
export function namedFolder(
  hue: FileHue,
  mark: Shape,
  open: boolean
): FileDrawing {
  const front = mark.fit(MARK)
  const base = open
    ? openFolder.back.add(openFolder.front)
    : folder.back.add(folder.front, fill("M1.75 9H22.25V12H1.75Z"))
  // Slivers between the mark's own parts would read as dirt.
  const [first, ...rest] = clear(base, front)!
    .parts()
    .filter(({ bounds }) => bounds.x < MARK[0] && bounds.width > 3)
  return { hue, front, back: join(first!, ...rest) }
}

/** The page, with its folded corner behind it. */
export const page = {
  front: fill(
    "M6.9 1.75H11.1C11.65 1.75 12.1 2.2 12.1 2.75V6.2C12.1 8.85 13.25 10 15.9 10H19.9C20.45 10 20.9 10.45 20.9 11V18.3C20.9 20.9 19.5 22.25 16.95 22.25H7.05C4.5 22.25 3.1 20.9 3.1 18.3V5.7C3.1 3.1 4.4 1.75 6.9 1.75Z"
  ),
  back: fill(
    "M13.9 3.35C13.9 2.45 14.9 2.05 15.5 2.68L20.05 7.2C20.7 7.85 20.25 8.2 19.4 8.2H15.95C14.5 8.2 13.9 7.6 13.9 6.15Z"
  ),
}
