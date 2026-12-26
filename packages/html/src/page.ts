export type PageSettings = {
  theme?: "light" | "dark"
  fidelity?: "low"
  notesHidden: boolean
  strict: boolean
  /** Widths to show side by side, from `?frames=390,1280`. */
  frames?: number[]
  /** Set inside one of those frames: the width it renders at. */
  frame?: number
  /** The theme, from `?look=primary=260_0.15,radius=large`: wins over `data-look`. */
  look?: string
}

/** Page settings from the URL, which wins over what the HTML sets. */
export function readPageSettings(search: string): PageSettings {
  const params = new URLSearchParams(search)
  const theme = params.get("theme")
  const frame = Number(params.get("wf-frame"))
  return {
    theme: theme === "dark" || theme === "light" ? theme : undefined,
    fidelity: params.get("fidelity") === "low" ? "low" : undefined,
    notesHidden: params.get("notes") === "off",
    strict: params.has("wf-strict"),
    frames: readWidths(params.get("frames")),
    frame: Number.isFinite(frame) && frame > 0 ? frame : undefined,
    look: params.get("look") || undefined,
  }
}

export function readWidths(value: string | null | undefined) {
  if (!value) return undefined
  const widths = value
    .split(",")
    .map((width) => Number(width.trim()))
    .filter((width) => Number.isFinite(width) && width >= 240 && width <= 3840)
  return widths.length > 0 ? widths : undefined
}

/** The page's own URL at one frame width, keeping its other settings. */
export function getFrameUrl(href: string, width: number) {
  const url = new URL(href)
  url.searchParams.delete("frames")
  url.searchParams.set("wf-frame", String(width))
  return url.toString()
}
