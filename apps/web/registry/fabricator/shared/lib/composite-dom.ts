// What the Composite parts ask of the page.
import type { Point } from "@/registry/bases/__base__/lib/composite-model"

/** Elements Tab can reach, unless something hides them. */
export const FOCUSABLE =
  'a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), summary, iframe, audio[controls], video[controls], [contenteditable]:not([contenteditable="false"], [tabindex="-1"]), [tabindex]:not([tabindex="-1"])'

/** Whether it is an element. `instanceof` would deny one in another window. */
export function isElement(
  target: EventTarget | null | undefined
): target is Element {
  return (
    !!target && "nodeType" in target && target.nodeType === Node.ELEMENT_NODE
  )
}

/** Where Control and a click open the menu, and no key does. */
export function isMac() {
  return navigator.platform.startsWith("Mac")
}

export function isRtl(element: Element) {
  return getComputedStyle(element).direction === "rtl"
}

/** Whether the element is drawn, whatever hides it: its own CSS or an ancestor's. */
export function isVisible(element: Element) {
  // Test environments without layout don't have the method.
  return element.checkVisibility?.({ visibilityProperty: true }) ?? true
}

/** Whether `a` comes first in the document. */
export function isBefore(a: Node, b: Node) {
  return (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0
}

/** What to call an element out loud when nothing named it. */
export function getName(element: Element) {
  return (
    element.getAttribute("aria-label") ??
    (element.textContent ?? "").trim().replace(/\s+/g, " ").slice(0, 60)
  )
}

/** The nearest ancestor with a box of its own. */
export function getParentBox(element: HTMLElement) {
  let parent = element.parentElement
  while (parent && !(parent.offsetWidth && parent.offsetHeight))
    parent = parent.parentElement
  return parent
}

/** What the element scrolls in, itself included. Nothing where that is the page. */
function getScroller(element: HTMLElement) {
  const { body, documentElement } = element.ownerDocument
  let parent: HTMLElement | null = element
  while (parent && parent !== body && parent !== documentElement) {
    if (/auto|scroll/.test(getComputedStyle(parent).overflow)) return parent
    parent = parent.parentElement
  }
}

/** The part of the window where the element can be seen. */
export function getView(element: HTMLElement) {
  const { innerWidth, innerHeight } =
    element.ownerDocument.defaultView ?? window
  const box = getScroller(element)?.getBoundingClientRect()
  return {
    left: Math.max(0, box?.left ?? 0),
    top: Math.max(0, box?.top ?? 0),
    right: Math.min(innerWidth, box?.right ?? Infinity),
    bottom: Math.min(innerHeight, box?.bottom ?? Infinity),
  }
}

/** The middle of the element in the viewport, which turning and growing keep. */
export function getCenter(element: Element): Point {
  const { left, top, width, height } = element.getBoundingClientRect()
  return { x: left + width / 2, y: top + height / 2 }
}

/** How much larger than its layout the element is drawn: 1 unless an ancestor scales it. */
export function getScale(element: HTMLElement | null): Point {
  if (!element) return { x: 1, y: 1 }
  const box = element.getBoundingClientRect()
  // Layout sizes are whole pixels.
  const ratio = (drawn: number, laidOut: number) =>
    !laidOut || Math.abs(drawn - laidOut) < 1 ? 1 : drawn / laidOut
  return {
    x: ratio(box.width, element.offsetWidth),
    y: ratio(box.height, element.offsetHeight),
  }
}

/** Where the element's own `translate` has it now, part-way through a glide included. */
export function getTranslate(element: Element): Point {
  const [x, y] = getComputedStyle(element).translate.split(" ").map(parseFloat)
  return { x: x || 0, y: y || 0 }
}

export function toTranslate({ x, y }: Point) {
  return x || y ? x + "px " + y + "px" : ""
}
