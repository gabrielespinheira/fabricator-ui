// Base UI's popup props on UI SDK (contract 1), as pure functions.
//
// Base UI takes `true` and `false`, refs and functions for where focus goes,
// refs and functions for the anchor, and functions for offsets. UI SDK takes
// named settings, elements, functions that return an element, and numbers.
// These convert one into the other where the popup parts take them.
//
// A focus function that returns `true` or `false` instead of an element
// leaves focus to UI SDK (the popup itself on open, the trigger on close);
// an offset function is read when the popup renders (parity-exceptions.json).
import * as React from "react"

type FocusSetting<Target> =
  | boolean
  | { current: Target | null }
  | (() => Target | boolean | null | undefined | void)

type Rect = { x: number; y: number; width: number; height: number }
type Measurable = { getBoundingClientRect: () => Rect }

type AnchorSetting<Target extends Measurable> =
  | Target
  | { current: Measurable | null }
  | (() => Measurable | null)
  | null
  | undefined

const EMPTY_RECT: Rect = { x: 0, y: 0, width: 0, height: 0 }

function toFocusTarget<Target>(
  setting: Exclude<FocusSetting<Target>, boolean>
): () => Target | undefined {
  return () => {
    const target = typeof setting === "function" ? setting() : setting.current
    return typeof target === "boolean" || target == null ? undefined : target
  }
}

/** Where focus goes on open, in UI SDK's terms. */
function toInitialFocus<Target>(setting: FocusSetting<Target> | undefined) {
  if (setting === undefined) return undefined
  if (setting === true) return "auto"
  if (setting === false) return "none"
  return toFocusTarget(setting)
}

/** Where focus goes on close, in UI SDK's terms. */
function toFinalFocus<Target>(setting: FocusSetting<Target> | undefined) {
  if (setting === undefined) return undefined
  if (setting === true) return "trigger"
  if (setting === false) return "none"
  return toFocusTarget(setting)
}

/**
 * The anchor UI SDK positions against. A ref or a function becomes a virtual
 * anchor that measures it on every read, as Base UI resolves it late.
 */
function toAnchor<Target extends Measurable>(
  anchor: AnchorSetting<Target>
): Target | Measurable | null | undefined {
  if (anchor == null) return anchor
  if (typeof anchor === "function") {
    return {
      getBoundingClientRect: () =>
        anchor()?.getBoundingClientRect() ?? EMPTY_RECT,
    }
  }
  if ("current" in anchor) {
    return {
      getBoundingClientRect: () =>
        anchor.current?.getBoundingClientRect() ?? EMPTY_RECT,
    }
  }
  return anchor
}

/** An offset in pixels; a function is read now. */
function toOffset(offset: number | (() => number) | undefined) {
  return typeof offset === "function" ? offset() : offset
}

type PopupDialect = {
  anchor?: AnchorSetting<HTMLElement>
  sideOffset?: number | (() => number)
  alignOffset?: number | (() => number)
  initialFocus?: FocusSetting<HTMLElement>
  finalFocus?: FocusSetting<HTMLElement>
}

/** A popup part's props with Base UI's forms of `Keys`. */
type WithPopupDialect<Props, Keys extends keyof PopupDialect> = Omit<
  Props,
  Keys
> &
  Pick<PopupDialect, Keys>

/** The anchor as UI SDK takes it, kept while `anchor` stays the same. */
function useAnchor(anchor: AnchorSetting<HTMLElement>) {
  return React.useMemo(() => toAnchor(anchor), [anchor])
}

export {
  toAnchor,
  toFinalFocus,
  toInitialFocus,
  toOffset,
  useAnchor,
  type AnchorSetting,
  type FocusSetting,
  type WithPopupDialect,
}
