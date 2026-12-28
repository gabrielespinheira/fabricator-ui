import { type SiteIconLibrary } from "@/lib/site-settings"

import { PREVIEW_DEVICES, type PreviewDeviceId } from "./look"

// The hero's screen as captured markup: the block's own HTML once its data and
// charts are in, saved to public/hero by `bun run hero:capture`,
// one for each icon pack: icons are markup, not something a style can change.
export const SNAPSHOT_DEVICES = PREVIEW_DEVICES.map(({ id }) => id)
export type SnapshotDevice = PreviewDeviceId

export function getSnapshotFile(
  device: SnapshotDevice,
  iconLibrary: SiteIconLibrary
) {
  return `${device}-${iconLibrary}.html`
}

// What the site's look puts on <html>: the theme and font classes, the colour
// seeds and spinner variables, and the theme's data attributes.
const isLookAttribute = (name: string) =>
  name === "class" || name === "style" || name.startsWith("data-")

/**
 * Puts one page's look on another. A snapshot runs no scripts, so it can't
 * read the settings itself: the page around it copies its own <html> over.
 */
export function copyLook(from: Element, to: Element) {
  for (const { name } of [...to.attributes]) {
    if (isLookAttribute(name) && !from.hasAttribute(name)) {
      to.removeAttribute(name)
    }
  }
  for (const { name, value } of from.attributes) {
    if (isLookAttribute(name) && to.getAttribute(name) !== value) {
      to.setAttribute(name, value)
    }
  }
}

// A still has nothing to animate, and a colour that fades in would lag behind
// the page around it. Its chart was drawn at one density, so it scales to the
// box it has now.
const STILL_CSS = `*,*::before,*::after{transition:none!important;animation-duration:0s!important}
.recharts-wrapper,.recharts-surface{width:100%!important;height:100%!important}`

/**
 * A script-free document of the captured markup, in a page's own styles and
 * the device's `css`.
 */
export function getSnapshotDocument(page: Document, markup: string, css = "") {
  const styles = [
    ...page.querySelectorAll("link[rel='stylesheet'], style"),
  ].map((element) => element.outerHTML)
  const html = page.documentElement.cloneNode(false) as Element
  const body = page.body.cloneNode(false) as Element
  body.innerHTML = markup
  html.innerHTML = `<head>${styles.join("")}<style>${STILL_CSS}\n${css}</style></head>`
  html.append(body)
  return `<!doctype html>${html.outerHTML}`
}
