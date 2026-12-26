const digit = /\p{Nd}/u

/** The digits of a text as 0 to 9, whatever script they are written in. */
function getDigits(text: string) {
  return text.replace(/\P{Nd}/gu, "").replace(/[^0-9]/gu, (char) => {
    const code = char.codePointAt(0)!
    let zero = code
    while (digit.test(String.fromCodePoint(zero - 1))) zero--
    return String((code - zero) % 10)
  })
}

const plus = /^\P{Nd}*[+\uff0b]/u

/** Drops the 0 of "+44 (0)20 7946 0958", which only callers at home dial. */
function withoutHomeZero(text: string) {
  return plus.test(text) ? text.replace("(0)", "") : text
}

/**
 * The digits of a whole number, its calling code first. A national number has
 * no "+" before it, and one that starts with "00" is shorter.
 */
export function getWholeNumber(text: string) {
  const digits = getDigits(withoutHomeZero(text))
  if (plus.test(text)) return digits
  if (/^00\d{9}/.test(digits)) return digits.slice(2)
}

/** Whether a text is a whole number with another calling code. */
export function isFromElsewhere(text: string, code: string) {
  const whole = getWholeNumber(text)
  return whole !== undefined && !whole.startsWith(getDigits(code))
}

/** The country a whole number belongs to, if it is listed. */
export function findCountry<T extends { code: string }>(
  text: string,
  countries: readonly T[] = [],
  current?: T
) {
  const whole = getWholeNumber(text)
  if (whole === undefined) return
  let found: T | undefined
  let length = 0
  // Some share a code, so the current one comes first. Others start alike,
  // such as +1 and +1242, so the longest one wins.
  for (const country of current ? [current, ...countries] : countries) {
    const code = getDigits(country.code)
    if (code.length <= length || !whole.startsWith(code)) continue
    found = country
    length = code.length
  }
  return found
}

/**
 * The text a phone field shows. A mask groups the national digits, and those
 * it has no room for stay. The code of the field's own country goes, and a
 * number from another one stays whole.
 */
export function formatPhone(
  input: string,
  mask = "",
  options: {
    code?: string
    caret?: number
    previous?: string
    deletion?: string
  } = {}
) {
  const { caret: at = input.length, previous, deletion } = options
  // A mask can write its calling code, as in `+1 (###) ###-####`. The rest of
  // its digits stand for ones to type, like a `#`.
  const head = /^[^#\d]*\+[\d\s]*/.exec(mask)?.[0] ?? ""
  const pattern = head + mask.slice(head.length).replace(/\d/g, "#")
  const code = getDigits(options.code ?? "") || getDigits(head)

  /** The digits to group, and how many of them are before the caret. */
  function read(text: string, position: number) {
    const all = getDigits(withoutHomeZero(text))
    const whole = getWholeNumber(text)
    const isOwn =
      whole !== undefined && (code ? whole.startsWith(code) : head !== "")
    const start =
      whole === undefined
        ? 0
        : all.length - whole.length + (isOwn ? code.length : 0)
    const end = getDigits(withoutHomeZero(text.slice(0, position))).length
    return {
      digits: all.slice(start),
      before: Math.max(0, end - start),
      isOwn,
      isForeign: whole !== undefined && !isOwn,
    }
  }

  const { isOwn, isForeign, ...typed } = read(input, at)
  let { digits, before } = typed
  if (!mask) {
    if (!isOwn) return { value: input, caret: at }
    // Everything up to the code's last digit, and what set it apart.
    let value = withoutHomeZero(input)
    while (getDigits(value).length > digits.length) value = value.slice(1)
    value = value.replace(/^[^\p{Nd}(]+/u, "")
    return { value, caret: Math.max(0, value.length - input.length + at) }
  }
  if (isForeign) return { value: "+" + digits, caret: before + 1 }
  // Backspacing over punctuation should delete a digit instead of restoring the separator.
  if (previous && digits === read(previous, 0).digits) {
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
    const slot = pattern.indexOf("#", position)
    if (slot !== -1) {
      value += pattern.slice(position, slot)
      position = slot + 1
    }
    value += digits[i]
    if (i < before) caret = value.length
  }
  return { value, caret }
}

/**
 * What people dial before a number at home and leave out from abroad, by
 * calling code. Elsewhere it is a 0. Where a number can start with the same
 * digit, its length tells. From Google's libphonenumber.
 */
const trunks: Record<string, RegExp | undefined> = {
  "1": /^1(?=\d{10}$)/,
  "7": /^8(?=\d{10}$)/,
  "36": /^06/,
  "241": /^0(?=\d{8}$)/,
  "250": /^0(?=\d{9}$)/,
  "370": /^[08](?=\d{8}$)/,
  "375": /^(80|8|0)(?=\d{9}$)/,
  "993": /^8(?=\d{8}$)/,
}

/** Where the 0 is the number's own, so nothing goes. */
const noTrunk = ["39", "225", "226", "229", "242", "378", "992"]

/** A number as "+", calling code and digits, or "" while a part is missing. */
export function toE164(code: string | undefined, text: string) {
  const whole = getWholeNumber(text)
  // A calling code has up to three digits, and they aren't a number yet.
  if (whole !== undefined) return whole.length > 3 ? "+" + whole : ""
  const calling = getDigits(code ?? "")
  let digits = getDigits(text)
  if (!noTrunk.includes(calling))
    digits = digits.replace(trunks[calling] ?? /^0/, "")
  return calling && digits && "+" + calling + digits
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

/**
 * The items in the order they had, for a move that is taken back. Those that
 * came meanwhile keep their places, and those that went stay away.
 */
export function restoreOrder(
  items: readonly string[],
  before: readonly string[]
) {
  const kept = before.filter((id) => items.includes(id))
  let next = 0
  return items.map((id) => (kept.includes(id) ? kept[next++]! : id))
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

export const ZERO: Point = { x: 0, y: 0 }

/**
 * A length without the noise that measuring leaves behind it: a scale to divide
 * by, or Firefox, which lays a page out in sixtieths of a pixel.
 */
export function toHundredths(length: number) {
  const whole = Math.round(length)
  return Math.abs(length - whole) < 0.02
    ? whole
    : Math.round(length * 100) / 100
}

export type DropFilter =
  | string
  | readonly string[]
  | ((item: { id: string; type?: string }) => boolean)

export type Cell = { left: number; top: number; width: number; height: number }

/**
 * Where an arrow key takes an item, if anywhere. A list goes by its order. A
 * grid goes by what is drawn, so items of any width wrap as they like: to the
 * next on the same line, or to the one under or over most of it.
 */
export function getSortTarget(
  key: string,
  index: number,
  count: number,
  getCell: (index: number) => Cell,
  { axis, rtl = false }: { axis: SortAxis; rtl?: boolean }
) {
  const isAcross = key === "ArrowRight" || key === "ArrowLeft"
  if (!isAcross && key !== "ArrowDown" && key !== "ArrowUp") return
  if (axis !== "grid" && isAcross !== (axis === "x")) return
  const isForward = isAcross
    ? (key === "ArrowRight") !== rtl
    : key === "ArrowDown"
  const by = isForward ? 1 : -1
  const next = index + by
  const isItem = (at: number) => at >= 0 && at < count
  if (axis !== "grid") return isItem(next) ? next : undefined

  const own = getCell(index)
  const isInLine = (a: Cell, b: Cell) =>
    a.top < b.top + b.height && b.top < a.top + a.height
  if (isAcross)
    return isItem(next) && isInLine(own, getCell(next)) ? next : undefined
  let line: Cell | undefined
  let target: number | undefined
  let most = 0
  for (let at = next; isItem(at); at += by) {
    const cell = getCell(at)
    if (isInLine(own, cell)) continue
    line ??= cell
    if (!isInLine(line, cell)) break
    const shared =
      Math.min(own.left + own.width, cell.left + cell.width) -
      Math.max(own.left, cell.left)
    if (shared <= most) continue
    most = shared
    target = at
  }
  return target
}

/**
 * The slot a held piece takes: it passes each neighbour it covers half of, so
 * rows of any size change places once and stay. In a grid it finds its line
 * first, and the gap between two lines belongs to the one it comes from.
 */
export function getSortSlot(
  { x, y }: Point,
  index: number,
  [first, last]: readonly [number, number],
  getCell: (index: number) => Cell,
  {
    axis,
    gap = 0,
    rtl = false,
  }: { axis: SortAxis; gap?: number; rtl?: boolean }
) {
  const own = getCell(index)
  let line = y
  if (axis === "grid") {
    // Above or below the grid, it stays with the first or the last line.
    const { top, height } = getCell(last)
    line = Math.max(getCell(first).top, Math.min(top + height, y))
  }
  function isPast(other: number) {
    const cell = getCell(other)
    const isAfter = other > index
    if (axis === "grid") {
      let { top } = cell
      let bottom = top + cell.height
      const ownBottom = own.top + own.height
      if (top < ownBottom && own.top < bottom) {
        top = Math.min(top, own.top)
        bottom = Math.max(bottom, ownBottom)
      }
      if (line > bottom + (isAfter ? gap : 0)) return true
      if (line < top - (isAfter ? 0 : gap)) return false
    }
    const travel =
      axis === "y"
        ? y - cell.top - cell.height / 2
        : (x - cell.left - cell.width / 2) * (rtl ? -1 : 1)
    const half = (axis === "y" ? own.height : own.width) / 2
    return travel + (isAfter ? half : -half) > 0
  }
  let slot = index
  while (slot < last && isPast(slot + 1)) slot++
  if (slot === index) while (slot > first && !isPast(slot - 1)) slot--
  return slot
}

export type DropPosition = "inside" | "before" | "after"
export function getDropPosition(
  offset: number,
  length: number,
  rtl = false,
  nest = false
): DropPosition {
  if (nest && offset >= length / 4 && offset <= (length * 3) / 4)
    return "inside"
  return offset < length / 2 !== rtl ? "before" : "after"
}

/** A string or list matches the dragged ID or its type. */
export function acceptsDrop(id: string, accept?: DropFilter, type?: string) {
  if (accept === undefined) return true
  if (typeof accept === "function") return accept({ id, type })
  const matches = (key: string) => key === id || key === type
  return typeof accept === "string" ? matches(accept) : accept.some(matches)
}

/** How hard a drag this far into a scroller pulls it: -1 to 1, 0 away from both ends. */
export function getEdgePull(offset: number, length: number) {
  const edge = Math.min(48, length / 3)
  if (edge <= 0) return 0
  if (offset < edge) return Math.max(-1, (offset - edge) / edge)
  return Math.max(0, Math.min(1, (offset - length + edge) / edge))
}

// A flick under the distance threshold still counts when it is fast: this many
// pixels a second.
const flickSpeed = 500
const flickDistance = 12

export function getSwipeDirection(
  delta: Point,
  axis: Axis,
  threshold: number,
  velocity = 0
) {
  const distance = Math.abs(delta[axis])
  const isFast = Math.abs(velocity) >= flickSpeed
  // Flicked back on the way, which takes the swipe back.
  if (isFast && velocity * delta[axis] < 0) return
  const enough = distance >= threshold || (distance >= flickDistance && isFast)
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
