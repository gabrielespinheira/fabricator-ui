// Rules Input type="number" adds on top of its primitive, shared by React web
// and React Native: how its value, min, max and step are read, and how it
// steps. React Native also steps, clamps, parses and formats here, with the
// rules of Base UI's NumberField, which the website's field is built on.
// Plain functions: no React, DOM or React Native.

type NumberInputValue = string | number | readonly string[] | null | undefined

/**
 * The field's value. Numbers pass through; text is read the way a number
 * input's value attribute is written, so `defaultValue="1"` still works; empty
 * or unreadable is null. Undefined stays undefined: the field is uncontrolled.
 */
function readNumberInputValue(value: NumberInputValue) {
  if (value === undefined) return undefined
  if (typeof value === "number") return Number.isFinite(value) ? value : null
  if (typeof value !== "string" || value.trim() === "") return null
  const number = Number(value)
  return Number.isFinite(number) ? number : null
}

/** A min or max written as a number or text; absent when unreadable. */
function readNumberInputLimit(value: string | number | undefined) {
  return readNumberInputValue(value) ?? undefined
}

/** A step written as a number or text, or `any`; absent unless positive. */
function readNumberInputStep(value: string | number | undefined) {
  if (value === "any") return "any"
  const step = readNumberInputLimit(value)
  return step !== undefined && step > 0 ? step : undefined
}

type NumberInputKey = {
  key: string
  altKey?: boolean
  ctrlKey?: boolean
  metaKey?: boolean
  isComposing?: boolean
  keyCode?: number
}

/**
 * PageUp and PageDown step by the large step, as the WAI-ARIA spinbutton
 * pattern asks. The field already steps by the large step on Shift with an
 * arrow, so the page keys map to that arrow. With Ctrl, Cmd or Alt they stay
 * the browser's, and an input method that is composing keeps them.
 */
function getNumberInputPageKey(event: NumberInputKey) {
  if (event.isComposing || event.keyCode === 229) return null
  if (event.altKey || event.ctrlKey || event.metaKey) return null
  if (event.key === "PageUp") return "ArrowUp"
  if (event.key === "PageDown") return "ArrowDown"
  return null
}

/**
 * Steps a scrub of `delta` points takes, one per `sensitivity` points of
 * travel, with what is left carried into the next move so slow drags still
 * step. Signed: right (or down) is positive.
 */
function getScrubSteps(remainder: number, delta: number, sensitivity: number) {
  const unit = Math.max(1, sensitivity)
  const travel = remainder + delta
  const steps = Math.trunc(travel / unit)
  return { steps, remainder: travel - steps * unit || 0 }
}

/** A held stepper waits `delay` ms, then steps every `interval` ms. */
const NUMBER_INPUT_REPEAT = { delay: 400, interval: 60 } as const

type NumberInputRange = {
  min?: number
  max?: number
}

type NumberInputStep = NumberInputRange & {
  /** `"any"` steps by 1, as on the website. */
  step?: number | "any"
}

type NumberInputFormat = {
  locale?: Intl.LocalesArgument
  format?: Intl.NumberFormatOptions
}

type NumberInputState = NumberInputRange & {
  disabled?: boolean
  readOnly?: boolean
}

function getDecimalCount(value: number) {
  if (!Number.isFinite(value)) return 0
  const [mantissa, exponent] = String(value).toLowerCase().split("e")
  const decimals = mantissa?.split(".")[1]?.length ?? 0
  return Math.max(0, decimals - Number(exponent ?? 0))
}

/** Drops float noise: 0.1 + 0.2 is 0.3, to the precision of what was added. */
function roundToPrecision(value: number, ...parts: number[]) {
  const decimals = Math.min(
    20,
    Math.max(...parts.map((part) => getDecimalCount(part)))
  )
  return Number(value.toFixed(decimals))
}

function clampValue(value: number, { min, max }: NumberInputRange) {
  let clamped = value
  if (max !== undefined) clamped = Math.min(clamped, max)
  if (min !== undefined) clamped = Math.max(clamped, min)
  return clamped
}

function getStepAmount(step: NumberInputStep["step"]) {
  return typeof step === "number" && step > 0 ? step : 1
}

/**
 * The value one step up (`direction` 1) or down (-1), within min and max. An
 * empty field starts from the limit it moves away from, or from zero.
 */
function stepValue(
  value: number | null,
  direction: 1 | -1,
  { min, max, step }: NumberInputStep,
  amount = getStepAmount(step)
) {
  if (value === null) {
    const start = direction > 0 ? min : max
    if (start !== undefined) return clampValue(start, { min, max })
    return clampValue(direction * amount, { min, max })
  }
  const next = roundToPrecision(value + direction * amount, value, amount)
  return clampValue(next, { min, max })
}

function getSeparators(locale: Intl.LocalesArgument) {
  // Read from the text, as Hermes has no `formatToParts` for numbers. Ten
  // thousand, because Spanish and Polish group from five digits.
  const marks = new Intl.NumberFormat(locale, {
    useGrouping: true,
    minimumFractionDigits: 1,
  })
    .format(12_345.5)
    .split(/\p{Nd}+/u)
    .filter(Boolean)
  return {
    group: marks.length > 1 ? (marks[0] ?? "") : "",
    decimal: marks.at(-1) ?? ".",
  }
}

function escapeForPattern(text: string) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
}

/**
 * Reads typed text as a number: the locale's grouping and decimal separators,
 * a minus sign, and nothing else (currency signs and units drop out). A percent
 * field reads "15" as 0.15. Empty or unfinished text ("-", ".") is no value.
 */
function parseNumberText(
  text: string,
  { locale = "en-US", format }: NumberInputFormat = {}
) {
  const { group, decimal } = getSeparators(locale)
  // Spaces stand in for a narrow no-break space group separator.
  const normalized = text
    .replace(new RegExp(escapeForPattern(group), "g"), "")
    .replace(/\s/g, "")
    .replace(new RegExp(escapeForPattern(decimal), "g"), ".")
    .replace(/[−‒–]/g, "-")
    .replace(/[^0-9.-]/g, "")
  if (!/\d/.test(normalized)) return null
  const isNegative = normalized.startsWith("-")
  const digits = normalized.replace(/-/g, "")
  const parsed = Number(digits)
  if (!Number.isFinite(parsed)) return null
  const value = isNegative ? -parsed : parsed
  if (format?.style !== "percent") return value
  return Number((value / 100).toFixed(Math.min(20, getDecimalCount(value) + 2)))
}

// CLDR's English labels for the common units: short, narrow, then the long
// singular and plural. A narrow label that starts without a space hugs the
// number ("90°", "2.5kg").
const UNIT_LABELS: Record<string, [string, string, string, string]> = {
  byte: ["byte", "B", "byte", "bytes"],
  kilobyte: ["kB", "kB", "kilobyte", "kilobytes"],
  megabyte: ["MB", "MB", "megabyte", "megabytes"],
  gigabyte: ["GB", "GB", "gigabyte", "gigabytes"],
  terabyte: ["TB", "TB", "terabyte", "terabytes"],
  celsius: ["°C", "°C", "degree Celsius", "degrees Celsius"],
  fahrenheit: ["°F", "°", "degree Fahrenheit", "degrees Fahrenheit"],
  degree: ["deg", "°", "degree", "degrees"],
  percent: ["%", "%", "percent", "percent"],
  millisecond: ["ms", "ms", "millisecond", "milliseconds"],
  second: ["sec", "s", "second", "seconds"],
  minute: ["min", "m", "minute", "minutes"],
  hour: ["hr", "h", "hour", "hours"],
  day: ["day", "d", "day", "days"],
  week: ["wk", "w", "week", "weeks"],
  month: ["mth", "m", "month", "months"],
  year: ["yr", "y", "year", "years"],
  millimeter: ["mm", "mm", "millimeter", "millimeters"],
  centimeter: ["cm", "cm", "centimeter", "centimeters"],
  meter: ["m", "m", "meter", "meters"],
  kilometer: ["km", "km", "kilometer", "kilometers"],
  inch: ["in", "″", "inch", "inches"],
  foot: ["ft", "′", "foot", "feet"],
  yard: ["yd", "yd", "yard", "yards"],
  mile: ["mi", "mi", "mile", "miles"],
  gram: ["g", "g", "gram", "grams"],
  kilogram: ["kg", "kg", "kilogram", "kilograms"],
  ounce: ["oz", "oz", "ounce", "ounces"],
  pound: ["lb", "lb", "pound", "pounds"],
  milliliter: ["mL", "mL", "milliliter", "milliliters"],
  liter: ["L", "L", "liter", "liters"],
}

// Marks glue to the number in every form but long; letters only when narrow.
const HUGGING_MARKS = new Set(["°", "°C", "°F", "%", "″", "′"])

/**
 * A unit value formatted without the engine's unit support: the number in
 * the locale, then the unit's CLDR English label. For engines whose
 * `style: "unit"` is missing or wrong, as Hermes' is.
 */
function formatUnitValue(
  value: number,
  locale: Intl.LocalesArgument,
  {
    unit = "",
    unitDisplay = "short",
    style: _style,
    ...options
  }: Intl.NumberFormatOptions
) {
  const number = new Intl.NumberFormat(locale, options).format(value)
  const label = (
    name: string,
    plural: boolean,
    display: string = unitDisplay
  ) => {
    const labels = UNIT_LABELS[name]
    if (!labels) return name
    if (display === "long") return labels[plural ? 3 : 2]
    return labels[display === "narrow" ? 1 : 0]
  }
  const [numerator = unit, denominator] = unit.split("-per-")
  const isPlural = Math.abs(value) !== 1
  if (denominator) {
    // "km/h": the denominator takes its narrow label.
    return unitDisplay === "long"
      ? `${number} ${label(numerator, isPlural)} per ${label(denominator, false)}`
      : `${number} ${label(numerator, isPlural)}/${label(denominator, false, "narrow")}`
  }
  const text = label(numerator, isPlural)
  if (unitDisplay === "long") return `${number} ${text}`
  const hugs =
    HUGGING_MARKS.has(text) || (unitDisplay === "narrow" && text.length <= 2)
  return hugs ? `${number}${text}` : `${number} ${text}`
}

let canFormatUnits: boolean | undefined

/** Whether this engine formats units as browsers do: Hermes doesn't. */
function supportsUnitFormat() {
  if (canFormatUnits === undefined) {
    try {
      canFormatUnits =
        new Intl.NumberFormat("en-US", {
          style: "unit",
          unit: "kilogram",
          unitDisplay: "short",
        }).format(2.5) === "2.5 kg" &&
        new Intl.NumberFormat("en-US", {
          style: "unit",
          unit: "degree",
          unitDisplay: "narrow",
        }).format(90) === "90°"
    } catch {
      canFormatUnits = false
    }
  }
  return canFormatUnits
}

/** The value as the field shows it when it isn't being edited. */
function formatNumberValue(
  value: number | null,
  { locale, format }: NumberInputFormat = {}
) {
  if (value === null || Number.isNaN(value)) return ""
  if (format?.style === "unit" && !supportsUnitFormat()) {
    return formatUnitValue(value, locale, format)
  }
  return new Intl.NumberFormat(locale, format).format(value)
}

/** What typed text commits to when the field loses focus: parsed, then clamped. */
function commitNumberText(
  text: string,
  { min, max, locale, format }: NumberInputRange & NumberInputFormat
) {
  const parsed = parseNumberText(text, { locale, format })
  if (parsed === null) return null
  return clampValue(parsed, { min, max })
}

function canDecrement(
  value: number | null,
  { min, disabled, readOnly }: NumberInputState
) {
  if (disabled || readOnly) return false
  return value === null || min === undefined || value > min
}

function canIncrement(
  value: number | null,
  { max, disabled, readOnly }: NumberInputState
) {
  if (disabled || readOnly) return false
  return value === null || max === undefined || value < max
}

export {
  canDecrement,
  canIncrement,
  clampValue,
  commitNumberText,
  formatNumberValue,
  formatUnitValue,
  getNumberInputPageKey,
  getStepAmount,
  parseNumberText,
  stepValue,
  getScrubSteps,
  NUMBER_INPUT_REPEAT,
  readNumberInputLimit,
  readNumberInputStep,
  readNumberInputValue,
  roundToPrecision,
  type NumberInputFormat,
  type NumberInputRange,
  type NumberInputState,
  type NumberInputStep,
  type NumberInputValue,
}
