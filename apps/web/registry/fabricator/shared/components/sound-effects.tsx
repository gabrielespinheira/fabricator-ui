"use client"

import * as React from "react"

import { chooseSound } from "@/registry/bases/__base__/lib/sound-recipes"
import {
  getSoundsEnabled,
  isSoundName,
  playSound,
  setSoundsEnabled,
  setSoundVolume,
  type SoundName,
} from "@/registry/bases/__base__/lib/sounds"

/*
 * <SoundEffects /> gives every component interface sounds without touching
 * their source. Render it once near the root. While mounted it listens on the
 * document and picks a sound from what was clicked or what appeared, using
 * the same ARIA roles and data-slot names every base shares.
 *
 * Override per element with data-sound="<name>", or silence an element (and
 * everything inside it) with data-sound="none".
 */

const INTERACTIVE = [
  "[data-sound]",
  "button",
  "a[data-slot]",
  "summary",
  "input[type=checkbox]",
  "input[type=radio]",
  "[aria-pressed]",
  ...[
    "button",
    "switch",
    "checkbox",
    "radio",
    "tab",
    "option",
    "menuitem",
    "menuitemcheckbox",
    "menuitemradio",
    "treeitem",
  ].map((role) => `[role=${role}]`),
].join(", ")

/** What the click resolver needs to know about the clicked control. */
export type ClickTarget = {
  /** data-sound on the control or its nearest ancestor that has one. */
  sound?: string | null
  role?: string | null
  tag: string
  type?: string | null
  slot?: string | null
  disabled?: boolean
  hasPopup?: boolean
  pressed?: boolean
  /** Whether the control has aria-expanded: a disclosure trigger. */
  expandable?: boolean
  /** Button variant from data-variant, or read from the classes it renders. */
  variant?: string | null
  size?: string | null
  /** "previous" or "next" for paging and carousel controls. */
  direction?: "previous" | "next" | null
  /** A calendar day (it carries data-day). */
  day?: boolean
  /** A link inside Pagination (Base UI's Button replaces its data-slot). */
  paging?: boolean
}

/** Sounds that depend on the state the click commits. */
export type DeferredSound =
  | "switch"
  | "checkbox"
  | "toggle"
  | "tab"
  | "disclosure"

export type ClickSound = {
  sound: SoundName | DeferredSound
  pitch?: number
}

const ROW_SLOTS = [
  "sidebar-menu-button",
  "sidebar-menu-sub-button",
  "navigation-menu-link",
  "breadcrumb-link",
]

export function resolveClickSound(target: ClickTarget): ClickSound | null {
  if (target.disabled) return null
  if (target.sound) {
    return isSoundName(target.sound) ? { sound: target.sound } : null
  }
  // Triggers that open a popup stay quiet: the popup plays when it appears.
  if (target.hasPopup) return null

  const { role, slot, tag, type } = target
  if (slot === "slide-to-confirm" || slot === "hold-button") return null
  if (role === "switch" || slot === "switch") return { sound: "switch" }
  if (
    role === "checkbox" ||
    role === "menuitemcheckbox" ||
    (tag === "input" && type === "checkbox")
  ) {
    return { sound: "checkbox" }
  }
  if (slot === "toggle-group-item" || slot === "toggle" || target.pressed) {
    return { sound: "toggle" }
  }
  if (slot === "bottom-nav-item" || slot === "app-shell-bottom-nav-item") {
    return { sound: tag === "a" ? "tick" : "tab" }
  }
  if (role === "tab") return { sound: "tab" }
  // One choice from a set.
  if (
    role === "radio" ||
    role === "menuitemradio" ||
    role === "option" ||
    (tag === "input" && type === "radio") ||
    target.day
  ) {
    return { sound: "pick" }
  }
  // The sidebar toggles quietly: it opens and closes too often to sound.
  if (slot === "sidebar-trigger" || slot === "sidebar-rail") return null
  // Accordions, collapsibles and <details>.
  if (target.expandable || tag === "summary") return { sound: "disclosure" }

  if (slot === "carousel-previous" || slot === "carousel-next") {
    return { sound: "whisk" }
  }
  // A directional control drawn as a Button (it carries data-variant, like
  // the questionnaire's Previous and Next) keeps the button sound below.
  if (
    target.paging ||
    (target.direction && slot !== "button" && !target.variant)
  ) {
    return { sound: "page" }
  }

  // Rows and links: the lightest sound, since there are many of them.
  if (
    role === "menuitem" ||
    role === "treeitem" ||
    (slot && ROW_SLOTS.includes(slot))
  ) {
    return { sound: "tick" }
  }

  if (slot === "button" || tag === "button" || role === "button") {
    const sound: SoundName =
      target.variant === "default"
        ? "press"
        : target.variant === "link"
          ? "tick"
          : "tap"
    return { sound }
  }
  if (tag === "a" && slot) return { sound: "tick" }
  return null
}

/** The sound for a deferred click once the new state has committed. */
export function resolveStateSound(
  kind: Exclude<DeferredSound, "tab">,
  on: boolean
): SoundName {
  switch (kind) {
    case "switch":
      return on ? "toggle-on" : "toggle-off"
    case "checkbox":
      return on ? "check" : "uncheck"
    case "toggle":
      return on ? "latch" : "unlatch"
    case "disclosure":
      return on ? "expand" : "collapse"
  }
}

// Surfaces that open over the page, by kind.
const POPUP_SLOTS = [
  "popover-content",
  "dropdown-menu-content",
  "dropdown-menu-sub-content",
  "context-menu-content",
  "context-menu-sub-content",
  "select-content",
  "combobox-content",
  "navigation-menu-content",
]
const DIALOG_SLOTS = ["dialog-content", "search"]
const ALERT_SLOTS = ["alert-dialog-content"]
const PANEL_SLOTS = ["sheet-content", "drawer-popup", "drawer-content"]
const TOAST_SLOTS = ["toast"]

const SURFACE_SOUNDS: [string[], SoundName, SoundName][] = [
  [POPUP_SLOTS, "pop", "dismiss"],
  [DIALOG_SLOTS, "open", "close"],
  [ALERT_SLOTS, "alert", "close"],
  [PANEL_SLOTS, "slide-in", "slide-out"],
]

/** The sound for a toast of this type (Base UI and Sonner set data-type). */
export function resolveToastSound(
  type: string | null | undefined
): SoundName | null {
  switch (type) {
    case "success":
      return "success"
    case "error":
      return "error"
    case "warning":
      return "warning"
    // A loading toast plays when it settles into its final type.
    case "loading":
      return null
    default:
      return "notify"
  }
}

/** The sound for a surface with this data-slot appearing or going away. */
export function resolveSlotSound(
  slot: string | null | undefined,
  phase: "appear" | "disappear",
  type?: string | null
): SoundName | null {
  if (!slot) return null
  for (const [slots, appear, disappear] of SURFACE_SOUNDS) {
    if (slots.includes(slot)) return phase === "appear" ? appear : disappear
  }
  if (TOAST_SLOTS.includes(slot) && phase === "appear") {
    return resolveToastSound(type)
  }
  return null
}

const WATCHED = [
  ...[...SURFACE_SOUNDS.flatMap(([slots]) => slots), ...TOAST_SLOTS].map(
    (slot) => `[data-slot="${slot}"]`
  ),
  "[data-sonner-toast]",
].join(", ")

function buttonVariant(element: Element) {
  const variant = element.getAttribute("data-variant")
  if (variant) return variant
  // Base UI's Button (and the parts built on it, like AlertDialogAction)
  // doesn't set data-variant; every style gives the primary variant
  // bg-primary and the destructive one a destructive colour.
  const classes = ` ${element.getAttribute("class") ?? ""} `
  if (classes.includes(" bg-primary ")) return "default"
  if (/\s(bg|text)-destructive[\s/]/.test(classes)) return "destructive"
  if (classes.includes(" underline-offset-4 ")) return "link"
  return null
}

function direction(element: Element): ClickTarget["direction"] {
  const slot = element.getAttribute("data-slot") ?? ""
  if (slot.endsWith("-previous")) return "previous"
  if (slot.endsWith("-next")) return "next"
  // Calendar month buttons (react-day-picker class names).
  if (element.classList.contains("rdp-button_previous")) return "previous"
  if (element.classList.contains("rdp-button_next")) return "next"
  if (element.closest('[data-slot="pagination"]')) {
    const label = element.getAttribute("aria-label") ?? ""
    if (/prev/i.test(label)) return "previous"
    if (/next/i.test(label)) return "next"
  }
  return null
}

function describe(element: Element): ClickTarget {
  const soundHost = element.closest("[data-sound]")
  const hasPopup = element.getAttribute("aria-haspopup")
  return {
    sound: soundHost?.getAttribute("data-sound"),
    role: element.getAttribute("role"),
    tag: element.matches('a[data-slot="app-shell-bottom-nav-item"]:not([href])')
      ? "button"
      : element.tagName.toLowerCase(),
    type: element.getAttribute("type"),
    slot: element.getAttribute("data-slot"),
    disabled:
      element.hasAttribute("disabled") ||
      element.getAttribute("aria-disabled") === "true" ||
      element.hasAttribute("data-disabled"),
    hasPopup: hasPopup !== null && hasPopup !== "false",
    pressed: element.hasAttribute("aria-pressed"),
    expandable: element.hasAttribute("aria-expanded"),
    variant: buttonVariant(element),
    size: element.getAttribute("data-size"),
    direction: direction(element),
    day: element.hasAttribute("data-day"),
    paging: element.closest('[data-slot="pagination"]') !== null,
  }
}

function isChecked(element: Element) {
  if (element instanceof HTMLInputElement) return element.checked
  return (
    element.getAttribute("aria-checked") === "true" ||
    element.hasAttribute("data-checked") ||
    element.getAttribute("data-state") === "checked"
  )
}

function isPressed(element: Element) {
  return (
    element.getAttribute("aria-pressed") === "true" ||
    element.hasAttribute("data-pressed") ||
    element.getAttribute("data-state") === "on" ||
    element.hasAttribute("data-selected")
  )
}

function isExpanded(element: Element) {
  if (element.tagName === "SUMMARY") {
    return element.parentElement?.hasAttribute("open") ?? false
  }
  return element.getAttribute("aria-expanded") === "true"
}

function slotOf(element: Element) {
  if (element.hasAttribute("data-sonner-toast")) return "toast"
  return element.getAttribute("data-slot")
}

function isOpen(element: Element) {
  // Search is open while it carries data-open (it never unmounts).
  if (element.getAttribute("data-slot") === "search") {
    return element.hasAttribute("data-open")
  }
  const state = element.getAttribute("data-state")
  return state !== "closed" && !element.hasAttribute("data-closed")
}

/** A slider's position from 0 to 1, for the notch's pitch. */
function sliderPosition(element: Element) {
  const input = element instanceof HTMLInputElement ? element : null
  const min = Number(input?.min || element.getAttribute("aria-valuemin") || 0)
  const max = Number(input?.max || element.getAttribute("aria-valuemax") || 100)
  const now = Number(input?.value ?? element.getAttribute("aria-valuenow"))
  if (!(max > min) || !Number.isFinite(now)) return 0.5
  return Math.min(1, Math.max(0, (now - min) / (max - min)))
}

function isSlider(element: Element) {
  return (
    element.getAttribute("role") === "slider" ||
    (element instanceof HTMLInputElement && element.type === "range")
  )
}

/**
 * The control a label stands for. Base UI gives the label's target id to a
 * hidden input beside its switch, checkbox or radio; the visible control is
 * the one with the role.
 */
function clickedControl(target: Element) {
  const control =
    target.closest("label")?.control ?? target.closest(INTERACTIVE) ?? target
  if (!(control instanceof HTMLInputElement) || control.tabIndex !== -1)
    return control
  const sibling = control.previousElementSibling
  return sibling?.matches("[role=switch], [role=checkbox], [role=radio]")
    ? sibling
    : control
}

// One set of listeners per document, however many <SoundEffects /> mount.
const installs = new WeakMap<Document, { count: number; remove: () => void }>()

/** Installs the document listeners; returns a cleanup function. */
export function installSoundEffects(root: Document = document) {
  const install = installs.get(root) ?? { count: 0, remove: listen(root) }
  install.count++
  installs.set(root, install)
  let installed = true
  return () => {
    if (!installed) return
    installed = false
    if (--install.count > 0) return
    install.remove()
    installs.delete(root)
  }
}

// Portalled overflow rows point back to the strip that owns their selection.
function selectionList(control: Element) {
  const owner = control.getAttribute("data-tab-owner")
  if (owner && control.matches('[role="menuitemradio"]')) {
    return control.ownerDocument
      .querySelector(
        `[data-slot="tab-strip-overflow"][data-tab-owner="${CSS.escape(owner)}"]`
      )
      ?.closest('[data-slot="tab-strip"]')
      ?.querySelector('[role="tablist"]')
  }
  return control.closest(
    '[role="tablist"], [data-slot="bottom-nav"], [data-slot="app-shell-bottom-nav"]'
  )
}

function selected(list: Element) {
  return list.querySelector(
    '[role="tab"][aria-selected="true"], [aria-current="page"]'
  )
}

function readState(control: Element, kind: Exclude<DeferredSound, "tab">) {
  if (kind === "toggle") return isPressed(control)
  if (kind === "disclosure") return isExpanded(control)
  return isChecked(control)
}

function listen(root: Document) {
  const announced = new WeakMap<Element, string>()
  const quiet = '[data-sound="none"]'
  const mutedPortals = new WeakSet<Element>()
  let frame = 0
  let active: ReturnType<typeof begin> | null = null
  let slider: Element | null = null
  let drawer: Element | null = null
  let repeatedList: Element | null = null
  let drag: { id: number; x: number; y: number; moved: boolean } | null = null

  // Keep the initiating control through the React commit, even if it is
  // removed or its popup renders in a portal. A new action ends this batch.
  function begin(target: Element, event: Event) {
    const control = clickedControl(target)
    const info = describe(control)
    const resolved = resolveClickSound(info)?.sound
    const overflow = control.matches('[role="menuitemradio"][data-tab-owner]')
    const navigation = resolved === "tab" || overflow
    const list = navigation ? selectionList(control) : null
    const state =
      resolved === "toggle" ||
      resolved === "switch" ||
      resolved === "checkbox" ||
      resolved === "disclosure"
        ? resolved
        : null
    const key = event instanceof KeyboardEvent ? event.key : null
    return {
      control,
      resolved,
      list,
      state,
      navigation,
      selected: list && selected(list),
      before: state && readState(control, state),
      popup: info.hasPopup,
      muted: Boolean(
        info.disabled ||
        target.closest(quiet) ||
        control.closest(quiet) ||
        mutedPortals.has(target.closest(WATCHED) ?? target)
      ),
      explicit: isSoundName(info.sound) ? info.sound : null,
      keyboard: key !== null,
      selecting:
        key === null ||
        /^(Arrow(Left|Right|Up|Down)|Home|End|Enter| )$/.test(key),
      repeat: event instanceof KeyboardEvent && event.repeat,
      clicked: false,
      sound: null as SoundName | null,
    }
  }

  function flush() {
    cancelAnimationFrame(frame)
    const action = active
    active = null
    if (!action || action.muted || !getSoundsEnabled()) return
    const { control, resolved, list, state, clicked } = action
    let sound = action.sound
    if (action.explicit && (clicked || sound)) {
      sound = action.explicit
    } else if (action.navigation) {
      const current = list?.isConnected && selected(list)
      if (action.selecting && current && current !== action.selected) {
        if (action.repeat) repeatedList = list ?? null
        else sound = chooseSound(sound, "note")
      } else if (sound === "dismiss") {
        sound = null
      }
    } else if (clicked && state) {
      const after = readState(control, state)
      // Native inputs have already toggled before click capture.
      if (
        after !== action.before ||
        control instanceof HTMLInputElement ||
        !control.isConnected
      ) {
        sound = chooseSound(sound, resolveStateSound(state, after))
      }
    } else if (clicked && isSoundName(resolved)) {
      sound = chooseSound(sound, resolved)
    }
    if (sound) playSound(sound)
  }

  function start(target: Element, event: Event) {
    flush()
    active = begin(target, event)
    frame = requestAnimationFrame(() => {
      // Base UI may attach the menu portal on its own first frame.
      if (active?.popup && !active.sound) frame = requestAnimationFrame(flush)
      else flush()
    })
  }

  function onGesture(event: Event) {
    const target = event.target
    if (!(target instanceof Element) || !getSoundsEnabled()) return
    if (event instanceof PointerEvent) {
      slider = target.closest('[data-slot="slider"], [role=slider]')
      drawer = target.closest('[data-slot="drawer-popup"]')
    }
    if (
      event instanceof PointerEvent &&
      event.button === 0 &&
      !target.closest(quiet) &&
      target.closest('[data-slot="resizable-handle"]:not([data-disabled])')
    ) {
      drag = {
        id: event.pointerId,
        x: event.clientX,
        y: event.clientY,
        moved: false,
      }
    }
    start(target, event)
  }

  function onClick(event: MouseEvent) {
    const target = event.target
    if (!(target instanceof Element) || !getSoundsEnabled()) return
    const control = clickedControl(target)
    if (active?.control !== control) start(target, event)
    if (active) active.clicked = true
  }

  function onKeyUp(event: KeyboardEvent) {
    if (!/^(Arrow|Home|End)/.test(event.key)) return
    if (active?.repeat) flush()
    if (repeatedList?.isConnected && getSoundsEnabled()) playSound("note")
    repeatedList = null
  }

  function onMove(event: PointerEvent) {
    if (!drag || drag.id !== event.pointerId || drag.moved) return
    if (Math.hypot(event.clientX - drag.x, event.clientY - drag.y) < 3) return
    drag.moved = true
    playSound("grab")
  }

  function onPointerEnd(event: PointerEvent) {
    slider = null
    // A swipe can outlast the initial press. Only a committed close
    // produces a mutation, so a drawer that springs back stays quiet.
    if (event.type === "pointercancel") active = null
    else if (!active && drawer?.isConnected && getSoundsEnabled())
      start(drawer, event)
    drawer = null
    if (drag?.id !== event.pointerId) return
    if (drag.moved && event.type === "pointerup") playSound("drop")
    drag = null
  }

  function notch(element: Element) {
    if (element.closest(quiet)) return
    playSound("notch", { pitch: 0.8 + sliderPosition(element) * 0.6 })
  }

  function onInput(event: Event) {
    if (event.target instanceof HTMLInputElement && isSlider(event.target))
      notch(event.target)
  }

  function consider(element: Element, mounted: boolean) {
    // DrawerContent is an inner scroll area. Its parent owns data-closed.
    if (
      element.matches('[data-slot="drawer-popup"] [data-slot="drawer-content"]')
    )
      return
    const open = mounted && isOpen(element)
    const type = element.getAttribute("data-type")
    const next = open ? `open:${type ?? ""}` : "closed"
    const previous = announced.get(element)
    if (previous === next) return
    announced.set(element, next)
    if ((!previous && !open) || element.closest(quiet)) return
    const slot = slotOf(element)
    if (slot !== "toast") {
      if (open && active?.muted) mutedPortals.add(element)
      if (mutedPortals.has(element)) {
        if (!open) mutedPortals.delete(element)
        return
      }
    }
    if (slot === "navigation-menu-content" && !active?.keyboard) return
    const sound = resolveSlotSound(slot, open ? "appear" : "disappear", type)
    if (!sound) return
    if (slot === "toast") {
      // A toast can arrive independently, including after a silent submit.
      if (!active || active.muted) {
        playSound(sound)
        return
      }
    }
    if (active) active.sound = chooseSound(active.sound, sound)
  }

  function visit(node: Node, mounted: boolean) {
    if (!(node instanceof Element)) return
    if (node.matches(WATCHED)) consider(node, mounted)
    node.querySelectorAll(WATCHED).forEach((element) => {
      consider(element, mounted)
    })
  }

  const observer = new MutationObserver((records) => {
    for (const record of records) {
      if (record.type === "attributes") {
        const element = record.target as Element
        if (record.attributeName === "aria-valuenow") {
          if ((active || slider?.contains(element)) && isSlider(element))
            notch(element)
        } else if (element.matches(WATCHED)) {
          consider(element, true)
        }
      } else {
        record.addedNodes.forEach((node) => {
          visit(node, true)
        })
        record.removedNodes.forEach((node) => {
          visit(node, false)
        })
      }
    }
  })

  const events = new AbortController()
  const capture = { capture: true, signal: events.signal }
  root.addEventListener("pointerdown", onGesture, capture)
  root.addEventListener("keydown", onGesture, capture)
  root.addEventListener("keyup", onKeyUp, capture)
  root.addEventListener("pointermove", onMove, capture)
  root.addEventListener("pointerup", onPointerEnd, capture)
  root.addEventListener("pointercancel", onPointerEnd, capture)
  root.addEventListener("click", onClick, capture)
  root.addEventListener("input", onInput, capture)
  observer.observe(root.body, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: [
      "data-state",
      "data-open",
      "data-closed",
      "data-type",
      "aria-valuenow",
    ],
  })

  return () => {
    cancelAnimationFrame(frame)
    events.abort()
    observer.disconnect()
  }
}

/**
 * Plays interface sounds for every component on the page while mounted.
 * Render it once, near the root, and pass the user's preference to `enabled`.
 */
export function SoundEffects({
  enabled,
  volume,
}: {
  /** Turns sounds on or off. Sounds are on by default. */
  enabled?: boolean
  /** Master volume, 0 to 1. */
  volume?: number
}) {
  React.useEffect(() => {
    if (enabled !== undefined) setSoundsEnabled(enabled)
  }, [enabled])

  React.useEffect(() => {
    if (volume !== undefined) setSoundVolume(volume)
  }, [volume])

  React.useEffect(() => installSoundEffects(), [])

  return null
}
