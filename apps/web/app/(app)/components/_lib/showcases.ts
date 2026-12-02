// The components whose /components card and dialog use a showcase written for
// the gallery (`_showcases/<slug>.tsx`) instead of the docs demo: charts
// without a card around them, small components in their sizes and states, and
// demos that replay on their own. The Code tab shows the same file.

export const SHOWCASE_SLUGS = [
  "area-chart",
  "avatar",
  "bar-chart",
  "blueprint",
  "bump-chart",
  "button",
  "candlestick-chart",
  "composition-chart",
  "donut-chart",
  "funnel-chart",
  "heat-calendar",
  "kbd",
  "label",
  "line-chart",
  "pie-chart",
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
  "toggle",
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
