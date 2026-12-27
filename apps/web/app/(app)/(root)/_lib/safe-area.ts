import {
  getHandheldSpec,
  type HandheldVariant,
} from "@/styles/base-fabricator/lib/device-model"

/** What the status bar and the home indicator cover, in the page's pixels. */
export type SafeArea = { top: number; bottom: number }

/** A handheld's safe area for a page laid out `viewport` pixels wide. */
export function getSafeArea(
  variant: HandheldVariant,
  viewport: number
): SafeArea {
  const { bezel, statusBar, insetBottom } = getHandheldSpec(variant)
  // The spec counts in shares of the body; the page is as wide as the screen.
  const bodyWidth = viewport / (1 - 2 * bezel)
  return {
    top: Math.round(statusBar.height * bodyWidth),
    bottom: Math.round(insetBottom * bodyWidth),
  }
}

/**
 * Keeps an App Shell page's content clear of the safe area while its surfaces
 * and scrims run to the screen's edges. A browser gives a page in a frame no
 * `env(safe-area-inset-*)`, so the page takes these rules instead.
 *
 * Drawers and dialogs often carry a `data-slot` of their own, so they are
 * found by their group class and by the overlay before them.
 */
export function getSafeAreaCss({ top, bottom }: SafeArea) {
  const drawer = `[class~="group/drawer-popup"]`
  const drawerInset = "var(--drawer-inset, 0.5rem)"
  return `[data-slot=sidebar-inset],[data-slot=sidebar][data-mobile=true]{padding-block:${top}px ${bottom}px}
[data-slot=app-shell-bottom-nav]{padding-bottom:calc(${bottom}px - var(--density-4))}
[data-slot=app-shell-bottom-nav-fade]{--tw-gradient-from-position:${bottom}px}
[data-slot=sheet-content]:not([data-side=bottom]){padding-top:${top}px}
[data-slot=sheet-content]:not([data-side=bottom])>[data-slot=sheet-close]{margin-top:${top}px}
[data-slot=sheet-content]:not([data-side=top]){padding-bottom:${bottom}px}
${drawer}:not([data-swipe-direction=down]){padding-top:max(0px,calc(${top}px - ${drawerInset}))}
${drawer}:not([data-swipe-direction=up]){padding-bottom:max(0px,calc(${bottom}px - ${drawerInset}))}
[data-slot=dialog-overlay]~[role=dialog]{max-height:calc(100dvh - ${2 * top}px)}
[data-slot=toast-viewport]{bottom:${bottom}px}`
}
