// The compiled styles the website renders at runtime. Blocks render from raw
// base sources inside a `.style-fabricator` scope (see app/(view)/view).
export const siteStyles = [
  {
    name: "base-fabricator",
    title: "Fabricator",
  },
] as const

export type Style = (typeof siteStyles)[number]

export async function getActiveStyle() {
  return siteStyles[0]
}

export function getStyle(name: string) {
  return siteStyles.find((style) => style.name === name)
}
