/** A mask groups national digits. A shorter mask must never erase a pasted number. */
export function formatPhone(
  input: string,
  mask: string,
  options: {
    code?: string
    caret?: number
    previous?: string
    deletion?: string
  } = {}
) {
  const { code, previous, deletion } = options
  const prefix = code && input.startsWith(code) ? code.length : 0
  let digits = input.slice(prefix).replace(/\D/g, "")
  let before = input
    .slice(prefix, options.caret ?? input.length)
    .replace(/\D/g, "").length
  // Backspacing over punctuation should delete a digit instead of restoring the separator.
  if (previous && digits === previous.replace(/\D/g, "")) {
    if (deletion === "deleteContentBackward" && before > 0) {
      digits = digits.slice(0, before - 1) + digits.slice(before)
      before--
    } else if (deletion === "deleteContentForward") {
      digits = digits.slice(0, before) + digits.slice(before + 1)
    }
  }
  let value = ""
  let caret = 0
  let position = 0
  for (let i = 0; i < digits.length; i++) {
    const slot = mask.indexOf("#", position)
    if (slot !== -1) {
      value += mask.slice(position, slot)
      position = slot + 1
    }
    value += digits[i]
    if (i < before) caret = value.length
  }
  return { value, caret }
}

export type SelectionLimits = {
  /** A pressed single choice clears itself. */
  allowEmpty?: boolean
  min?: number
  max?: number
}

export function changeSelection(
  values: readonly string[],
  id: string,
  mode: "single" | "multiple",
  { allowEmpty = false, min = 0, max = Infinity }: SelectionLimits = {}
) {
  if (mode === "single")
    return values[0] === id ? (allowEmpty ? [] : [id]) : [id]
  if (values.includes(id))
    return values.length <= min
      ? [...values]
      : values.filter((value) => value !== id)
  return values.length >= max ? [...values] : [...values, id]
}

/** International E.164 digits for a national number, or "" without both parts. */
export function toE164(code: string | undefined, national: string) {
  const digits = national.replace(/\D/g, "").replace(/^0+/, "")
  if (!code || !digits) return ""
  return "+" + code.replace(/\D/g, "") + digits
}
export function moveItem(
  order: readonly string[],
  id: string,
  index: number,
  fixed: readonly string[] = []
) {
  const next = [...order]
  const from = order.indexOf(id)
  if (
    from < 0 ||
    index < 0 ||
    index >= order.length ||
    !Number.isInteger(index) ||
    fixed.some((key) => {
      const position = order.indexOf(key)
      return (
        position >= Math.min(from, index) && position <= Math.max(from, index)
      )
    })
  )
    return next
  next.splice(from, 1)
  next.splice(index, 0, id)
  return next
}

/** The item that moved and its new neighbours, for "move X after Y" writes. */
export function getMoveDetail(
  order: readonly string[],
  next: readonly string[],
  id: string
) {
  const to = next.indexOf(id)
  return {
    id,
    from: order.indexOf(id),
    to,
    before: to < 0 ? undefined : next[to + 1],
    after: to < 1 ? undefined : next[to - 1],
  }
}

/** The pinned item a move would cross, if any. */
export function getMoveBlocker(
  order: readonly string[],
  id: string,
  index: number,
  fixed: readonly string[]
) {
  const from = order.indexOf(id)
  if (from < 0) return
  return fixed.find((key) => {
    const position = order.indexOf(key)
    return (
      key !== id &&
      position >= Math.min(from, index) &&
      position <= Math.max(from, index)
    )
  })
}

export type Axis = "x" | "y"
export type SortAxis = Axis | "grid"
export type Point = { x: number; y: number }
export type DropFilter =
  | string
  | readonly string[]
  | ((item: { id: string; type?: string }) => boolean)

export function getSortTarget(
  key: string,
  index: number,
  count: number,
  axis: SortAxis,
  columns: number,
  rtl = false
) {
  const horizontal = key === "ArrowRight" || key === "ArrowLeft"
  const vertical = key === "ArrowDown" || key === "ArrowUp"
  if (
    (!horizontal && !vertical) ||
    (horizontal && axis === "y") ||
    (vertical && axis === "x")
  )
    return
  const step = vertical && axis === "grid" ? columns : 1
  const forward = horizontal
    ? (key === "ArrowRight") !== rtl
    : key === "ArrowDown"
  const next = index + (forward ? step : -step)
  if (next < 0 || next >= count) return
  if (
    axis === "grid" &&
    horizontal &&
    Math.floor(index / columns) !== Math.floor(next / columns)
  )
    return
  return next
}

export function getDropPosition(
  offset: number,
  length: number,
  rtl = false,
  nest = false
): "before" | "after" | "inside" {
  if (nest && offset >= length / 4 && offset <= (length * 3) / 4)
    return "inside"
  return offset < length / 2 !== rtl ? "before" : "after"
}

export type ScrollFade = boolean | "both" | "start" | "end"
export function getScrollFade(
  offset: number,
  length: number,
  viewport: number,
  size: number,
  edges: ScrollFade = true,
  rtl = false
): [number, number] {
  const distance = Math.max(0, length - viewport)
  const start = resizeWithin(rtl ? -offset : offset, 0, distance)
  const extent = Math.max(0, Math.min(viewport / 2, size))
  const leading = edges && edges !== "end" ? Math.min(start, extent) : 0
  const trailing =
    edges && edges !== "start" ? Math.min(distance - start, extent) : 0
  return rtl ? [trailing, leading] : [leading, trailing]
}

/** A string or list matches the dragged ID or its type. */
export function acceptsDrop(id: string, accept?: DropFilter, type?: string) {
  if (accept === undefined) return true
  if (typeof accept === "function") return accept({ id, type })
  const matches = (key: string) => key === id || key === type
  return typeof accept === "string" ? matches(accept) : accept.some(matches)
}

// A flick under the distance threshold still counts when it is fast.
const flickSpeed = 0.5
const flickDistance = 12

export function getSwipeDirection(
  delta: Point,
  axis: Axis,
  threshold: number,
  velocity = 0
) {
  const distance = Math.abs(delta[axis])
  const enough =
    distance >= threshold ||
    (distance >= flickDistance && Math.abs(velocity) >= flickSpeed)
  if (!enough || distance <= Math.abs(delta[axis === "x" ? "y" : "x"])) return
  if (axis === "x") return delta.x < 0 ? "left" : "right"
  return delta.y < 0 ? "up" : "down"
}

/** Travel past a blocked end, eased so it never reaches the full dimension. */
export function rubberBand(offset: number, dimension: number) {
  if (!offset || dimension <= 0) return 0
  const travel = Math.abs(offset)
  const eased = (1 - 1 / ((travel * 0.55) / dimension + 1)) * dimension
  return Math.sign(offset) * eased
}

export function snapPoint(
  point: Point,
  grid?: number | readonly [number, number]
) {
  if (!grid) return point
  const [x, y] = typeof grid === "number" ? [grid, grid] : grid
  return {
    x: x > 0 ? Math.round(point.x / x) * x : point.x,
    y: y > 0 ? Math.round(point.y / y) * y : point.y,
  }
}

export type ResizeOptions = {
  min: number
  max: number
  axis?: Axis
  reverse?: boolean
  snapPoints?: readonly number[]
  step?: number
}

export function getResizeKeyValue(
  key: string,
  value: number,
  { axis = "x", min, max, reverse, snapPoints = [], step = 10 }: ResizeOptions
) {
  if (key === "Home") return min
  if (key === "End") return max
  const forward = axis === "y" ? "ArrowDown" : "ArrowRight"
  const back = axis === "y" ? "ArrowUp" : "ArrowLeft"
  if (key !== forward && key !== back) return
  const increase = (key === forward) !== Boolean(reverse)
  const stops = snapPoints.filter((point) => point >= min && point <= max)
  if (stops.length) {
    return increase
      ? Math.min(max, ...stops.filter((point) => point > value))
      : Math.max(min, ...stops.filter((point) => point < value))
  }
  return resizeWithin(value + (increase ? step : -step), min, max)
}
export function resizeWithin(
  value: number,
  min: number,
  max: number,
  snapPoints: readonly number[] = [],
  snapDistance = Infinity
) {
  const clamped = Math.max(min, Math.min(max, value))
  const nearest = snapPoints
    .filter((point) => point >= min && point <= max)
    .sort((a, b) => Math.abs(a - clamped) - Math.abs(b - clamped))[0]
  return nearest !== undefined && Math.abs(nearest - clamped) <= snapDistance
    ? nearest
    : clamped
}

/**
 * The committed size for a raw pointer size. With a collapsed size, travel
 * past halfway between it and the minimum collapses the panel.
 */
export function resolveSize(
  raw: number,
  {
    min,
    max,
    snapPoints,
    snapDistance,
    collapsedSize,
  }: {
    min: number
    max: number
    snapPoints?: readonly number[]
    snapDistance?: number
    collapsedSize?: number
  }
) {
  if (collapsedSize !== undefined && raw < (min + collapsedSize) / 2)
    return collapsedSize
  return resizeWithin(raw, min, max, snapPoints, snapDistance)
}

export function getTabIndex(
  key: string,
  current: number,
  count: number,
  vertical: boolean,
  rtl: boolean
) {
  if (key === "Home") return 0
  if (key === "End") return count - 1
  const forward = vertical ? "ArrowDown" : rtl ? "ArrowLeft" : "ArrowRight"
  const back = vertical ? "ArrowUp" : rtl ? "ArrowRight" : "ArrowLeft"
  if (key === forward) return (current + 1) % count
  if (key === back) return (current + count - 1) % count
}

/** Arrow keys on either axis move through a group of toggle buttons. */
export function getRovingIndex(
  key: string,
  current: number,
  count: number,
  rtl = false
) {
  if (key === "Home") return 0
  if (key === "End") return count - 1
  const forward =
    key === "ArrowDown" || key === (rtl ? "ArrowLeft" : "ArrowRight")
  const back = key === "ArrowUp" || key === (rtl ? "ArrowRight" : "ArrowLeft")
  if (forward) return (current + 1) % count
  if (back) return (current + count - 1) % count
}
