/**
 * Docs examples point at the website's public files (`/media/…`), which a wireframe
 * on another origin can't reach; point them at the website itself.
 */
export function resolvePublicUrls(
  html: string,
  siteUrl: string,
  publicDirectories: readonly string[]
) {
  if (publicDirectories.length === 0) return html
  const pattern = new RegExp(
    `(["'])/(${publicDirectories.map((name) => name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})/`,
    "g"
  )
  return html.replace(pattern, `$1${siteUrl}/$2/`)
}
