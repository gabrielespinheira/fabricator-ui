import { describe, expect, it } from "vitest"

import {
  createPointerFocusTracker,
  POINTER_FOCUS_ATTRIBUTE,
} from "./pointer-focus-model"

function createElement() {
  const attributes = new Set<string>()
  return {
    setAttribute: (name: string) => attributes.add(name),
    removeAttribute: (name: string) => attributes.delete(name),
    isMarked: () => attributes.has(POINTER_FOCUS_ATTRIBUTE),
  }
}

const key = (value: string, modifiers: Partial<KeyboardEvent> = {}) => ({
  key: value,
  metaKey: false,
  ctrlKey: false,
  altKey: false,
  ...modifiers,
})

describe("createPointerFocusTracker", () => {
  it("marks a region focused by a press", () => {
    const tracker = createPointerFocusTracker()
    const region = createElement()
    tracker.press(null)
    tracker.focus(region)
    expect(region.isMarked()).toBe(true)
  })

  it("keeps the mark when keys follow the press, so no ring appears", () => {
    const tracker = createPointerFocusTracker()
    const region = createElement()
    tracker.press(null)
    tracker.focus(region)
    tracker.key(key("ArrowDown"))
    tracker.key(key("Escape"))
    expect(region.isMarked()).toBe(true)
  })

  it("leaves a region reached by Tab or F6 unmarked", () => {
    for (const navigation of ["Tab", "F6"]) {
      const tracker = createPointerFocusTracker()
      const region = createElement()
      tracker.press(null)
      tracker.key(key(navigation, { shiftKey: true }))
      tracker.focus(region)
      expect(region.isMarked()).toBe(false)
    }
  })

  it("marks focus moved by a shortcut or Escape while the user points", () => {
    const tracker = createPointerFocusTracker()
    const trigger = createElement()
    tracker.press(null)
    tracker.key(key("Escape"))
    tracker.focus(trigger)
    expect(trigger.isMarked()).toBe(true)
  })

  it("marks focus moved before any input, as on page load", () => {
    const tracker = createPointerFocusTracker()
    const region = createElement()
    tracker.focus(region)
    expect(region.isMarked()).toBe(true)
  })

  it("ignores Tab with a modifier, which switches windows or tabs", () => {
    const tracker = createPointerFocusTracker()
    const region = createElement()
    tracker.key(key("Tab", { ctrlKey: true }))
    tracker.key(key("Tab", { metaKey: true }))
    tracker.focus(region)
    expect(region.isMarked()).toBe(true)
  })

  it("marks the focused region when a press lands inside it", () => {
    const tracker = createPointerFocusTracker()
    const region = createElement()
    tracker.key(key("Tab"))
    tracker.focus(region)
    expect(region.isMarked()).toBe(false)
    tracker.press(region)
    expect(region.isMarked()).toBe(true)
  })

  it("clears the mark when focus leaves", () => {
    const tracker = createPointerFocusTracker()
    const region = createElement()
    tracker.press(null)
    tracker.focus(region)
    tracker.blur(region)
    expect(region.isMarked()).toBe(false)
  })
})
