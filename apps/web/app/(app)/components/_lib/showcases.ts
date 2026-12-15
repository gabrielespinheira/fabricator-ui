// The components whose /components card and dialog use a showcase written for
// the gallery (`_showcases/<slug>.tsx`) instead of the docs demo: charts
// without a card around them, small components in their sizes and states,
// controls shown filled in, layouts that fit a card's width, and demos that
// replay on their own. The Code tab shows the same file.

export const SHOWCASE_SLUGS = [
  "area-chart",
  "avatar",
  "badge",
  "bar-chart",
  "bump-chart",
  "button",
  "candlestick-chart",
  "canvas",
  "card",
  "carousel",
  "composition-chart",
  "delta",
  "donut-chart",
  "editor",
  "funnel-chart",
  "heat-calendar",
  "hover-card",
  "input-otp",
  "instrument-dial",
  "kbd",
  "label",
  "line-chart",
  "password-strength",
  "pie-chart",
  "preview-rail",
  "progress",
  "radar-chart",
  "radial-chart",
  "rating",
  "sankey-chart",
  "skeleton",
  "slider",
  "spinner",
  "status-bar",
  "switch",
  "text-motion",
  "textarea",
  "toggle",
  "tooltip",
  "treemap",
] as const

export type ShowcaseSlug = (typeof SHOWCASE_SLUGS)[number]

export function isShowcaseSlug(slug: string): slug is ShowcaseSlug {
  return SHOWCASE_SLUGS.some((showcase) => showcase === slug)
}

/** The showcase's file, from the app's root, as the Code tab reads it. */
export function getShowcasePath(slug: ShowcaseSlug) {
  return `app/(app)/components/_showcases/${slug}.tsx`
}
