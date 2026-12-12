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
export type Point = { x: number; y: number }
export type DropFilter = string | readonly string[]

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
