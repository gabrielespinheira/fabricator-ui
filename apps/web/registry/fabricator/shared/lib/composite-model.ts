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

export function changeSelection(
  values: readonly string[],
  id: string,
  mode: "single" | "multiple"
) {
  if (mode === "single") return [id]
  return values.includes(id)
    ? values.filter((value) => value !== id)
    : [...values, id]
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

export type Axis = "x" | "y"
export type SortAxis = Axis | "grid"
export type Point = { x: number; y: number }
export type DropFilter = string | readonly string[]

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

export function getDropPosition(offset: number, length: number, rtl = false) {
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

export function acceptsDrop(id: string, accept?: DropFilter) {
  if (accept === undefined) return true
  return typeof accept === "string" ? id === accept : accept.includes(id)
}

export function getSwipeDirection(delta: Point, axis: Axis, threshold: number) {
  const distance = Math.abs(delta[axis])
  if (
    distance < threshold ||
    distance <= Math.abs(delta[axis === "x" ? "y" : "x"])
  )
    return
  if (axis === "x") return delta.x < 0 ? "left" : "right"
  return delta.y < 0 ? "up" : "down"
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
  snapPoints: readonly number[] = []
) {
  const clamped = Math.max(min, Math.min(max, value))
  return (
    snapPoints
      .filter((point) => point >= min && point <= max)
      .sort((a, b) => Math.abs(a - clamped) - Math.abs(b - clamped))[0] ??
    clamped
  )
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
