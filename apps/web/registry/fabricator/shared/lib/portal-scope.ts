"use client"

// Where a popup opens, and what it carries there. A portal leaves the part of
// the page that opened it, so a dialog opened from a dark panel would lose the
// panel's theme, and one opened in fullscreen or in another window would be
// drawn where nobody sees it. Every overlay asks `usePortalContainer` instead.
import * as React from "react"

/** A place for popups. `current` is read once, as one opens. */
type PortalContainer = {
  readonly current: HTMLElement | ShadowRoot | null
}

/** What a scope wears, on its own element and on the one its popups open in. */
type ScopeLook = {
  attributes: Record<string, string | undefined>
  style: Record<string, string | undefined>
  className: string
}

/** Elements that draw nothing of the page inside themselves. */
const CLOSED_ELEMENTS =
  "html, body, audio, canvas, embed, iframe, img, object, video"

const POPUP_PORTAL = "[data-base-ui-portal]"

function isShadowRoot(node: Node): node is ShadowRoot {
  return "host" in node && "fullscreenElement" in node
}

/** The element filling the screen, when the page is drawn inside one. */
function getFullscreenElement(root: Document | ShadowRoot): HTMLElement | null {
  const element = root.fullscreenElement
  if (!element || element.matches(CLOSED_ELEMENTS)) return null
  return element.closest<HTMLElement>("*")
}

/** Popups open at the end of the page, or in the element filling the screen. */
const PAGE_CONTAINER: PortalContainer = {
  get current() {
    return typeof document === "undefined"
      ? null
      : getFullscreenElement(document)
  },
}

/** `null` while a scope isn't on the page yet: its popups wait for it. */
const PortalContainerContext = React.createContext<PortalContainer | null>(
  PAGE_CONTAINER
)

/** What a popup's portal takes as its `container`. */
function usePortalContainer() {
  return React.useContext(PortalContainerContext)
}

function subscribeToFullscreen(onChange: () => void) {
  document.addEventListener("fullscreenchange", onChange)
  return () => document.removeEventListener("fullscreenchange", onChange)
}

/**
 * The same for a popup that stays mounted while it is closed, as toasts do,
 * and a Select's or a Combobox's list once it has been used: it moves as the
 * element filling the screen changes.
 */
function useLivePortalContainer() {
  const container = usePortalContainer()
  const fullscreen = React.useSyncExternalStore(
    subscribeToFullscreen,
    () => document.fullscreenElement,
    () => null
  )
  return React.useMemo<PortalContainer | null>(() => {
    // A new object for each element, since a portal reads `current` only once.
    fullscreen
    return (
      container && {
        get current() {
          return container.current
        },
      }
    )
  }, [container, fullscreen])
}

/** The element itself, for a part that calls `createPortal`. */
function getPortalNode(container: PortalContainer | null) {
  return container?.current ?? document.body
}

/** Whether an element is drawn dark: the nearest scheme around it decides. */
function isInDark(element: Element) {
  return (
    element
      .closest('.dark, [data-theme-scope="light"]')
      ?.classList.contains("dark") ?? false
  )
}

/** The class the dark tokens and the `dark:` utilities look for. */
function getSchemeClass(scheme: string | undefined) {
  return scheme === "dark" ? "dark" : undefined
}

/** The innermost place a scope's popups can open in and be seen. */
function findHostParent(scope: HTMLElement): HTMLElement | ShadowRoot {
  const root = scope.getRootNode()
  const page = isShadowRoot(root) ? root : scope.ownerDocument.body
  const fullscreen = getFullscreenElement(
    isShadowRoot(root) ? root : scope.ownerDocument
  )
  // A dialog hides the page behind it from screen readers, so the popups of a
  // scope inside one open inside it too.
  const popup = scope.closest<HTMLElement>(POPUP_PORTAL)
  if (!fullscreen?.contains(scope)) return popup ?? page
  return popup && fullscreen.contains(popup) ? popup : fullscreen
}

function wear(element: HTMLElement, look: ScopeLook, worn?: ScopeLook) {
  for (const name of Object.keys({ ...worn?.attributes, ...look.attributes })) {
    const value = look.attributes[name]
    if (value === undefined) element.removeAttribute(name)
    else element.setAttribute(name, value)
  }
  for (const name of Object.keys({ ...worn?.style, ...look.style })) {
    const value = look.style[name]
    if (value === undefined) element.style.removeProperty(name)
    else element.style.setProperty(name, value)
  }
  element.className = look.className
}

/**
 * The element a scope's popups open in. It wears what the scope wears, since
 * it sits at the end of the page, and is made when the first one opens.
 */
function createScopeContainer(
  scope: HTMLElement,
  getParent: () => HTMLElement | ShadowRoot | null | undefined
) {
  let host: HTMLElement | undefined
  let worn: ScopeLook | undefined
  return {
    get current() {
      const parent = getParent() ?? findHostParent(scope)
      if (!host) {
        host = scope.ownerDocument.createElement("div")
        host.dataset.slot = "fabricator-scope-popups"
        if (worn) wear(host, worn)
      }
      if (host.parentNode !== parent) parent.append(host)
      return host
    },
    wear(look: ScopeLook) {
      if (host) wear(host, look, worn)
      worn = look
    },
    remove() {
      host?.remove()
      host = undefined
    },
  }
}

export {
  createScopeContainer,
  getPortalNode,
  getSchemeClass,
  isInDark,
  type PortalContainer,
  PortalContainerContext,
  type ScopeLook,
  useLivePortalContainer,
  usePortalContainer,
}
