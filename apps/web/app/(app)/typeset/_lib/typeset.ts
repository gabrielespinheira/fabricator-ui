import { CLI_PACKAGE } from "@fabricator-ui/setup"

import { TYPEFACE_FAMILIES } from "@/lib/site-typefaces"
import {
  getInstallHeadingFont,
  isTypeface,
  TYPEFACE_INSTALL_FONT,
  TYPEFACE_OPTIONS,
  TYPEFACES,
  type Typeface,
} from "@/registry/fabricator/typeface"

/** A heading face over a text face. */
export type Pairing = { heading: Typeface; body: Typeface }

export type TypesetExample =
  | { name: string; label: string; kind: "specimen" | "document" }
  | { name: string; label: string; kind: "screen"; block: string }

/** What the preview pages through: the scale, two documents, four screens. */
export const TYPESET_EXAMPLES = [
  { name: "specimen", label: "Specimen", kind: "specimen" },
  { name: "article", label: "Article", kind: "document" },
  { name: "guide", label: "Guide", kind: "document" },
  {
    name: "dashboard",
    label: "Dashboard",
    kind: "screen",
    block: "finance-01",
  },
  { name: "settings", label: "Settings", kind: "screen", block: "settings-01" },
  { name: "inbox", label: "Inbox", kind: "screen", block: "mail-01" },
  {
    name: "assistant",
    label: "Assistant",
    kind: "screen",
    block: "assistant-01",
  },
] as const satisfies readonly TypesetExample[]

export type TypesetExampleName = (typeof TYPESET_EXAMPLES)[number]["name"]

export const TYPESET_EXAMPLE_NAMES = TYPESET_EXAMPLES.map(({ name }) => name)

/**
 * Documents keep their own sizes whatever the density (Markdown's 14, 16 or
 * 18px body), so the playground sets them on their own.
 */
export const DOCUMENT_SIZES = [
  { value: "sm", label: "14px" },
  { value: "default", label: "16px" },
  { value: "lg", label: "18px" },
] as const

export type DocumentSize = (typeof DOCUMENT_SIZES)[number]["value"]

export const DOCUMENT_SIZE_VALUES = DOCUMENT_SIZES.map(({ value }) => value)

export function getTypefaceLabel(typeface: Typeface) {
  return (
    TYPEFACE_OPTIONS.find(({ value }) => value === typeface)?.label ?? typeface
  )
}

/**
 * The variables that draw a pairing on this site, on any element or a
 * frame's root. Each face keeps its own tracking: SF Pro is tracked by the
 * system (type-scale.ts). The type variables resolve these where they are
 * declared, so the element needs a `data-density` too.
 */
export function getPairingStyle({ heading, body }: Pairing) {
  return {
    "--font-sans": TYPEFACE_FAMILIES[body],
    "--font-heading": TYPEFACE_FAMILIES[heading],
    "--font-tracking": body === "sf-pro" ? "0" : "1",
    "--font-heading-tracking": heading === "sf-pro" ? "0" : "1",
  }
}

/** The look values a pairing installs, as `--look` and `/init` read them. */
export function getPairingLook({ heading, body }: Pairing) {
  const values: Record<string, string> = {}
  if (body !== "inter") values.font = body
  if (heading !== body) values.fontHeading = heading
  return values
}

/** `npx fabricator-ui@latest create my-app --look "font=…,fontHeading=…"` */
export function getCreateCommand(pairing: Pairing) {
  const look = Object.entries(getPairingLook(pairing))
    .map(([key, value]) => `${key}=${value}`)
    .join(",")
  return [
    `npx ${CLI_PACKAGE} create my-app`,
    ...(look ? [`--look "${look}"`] : []),
  ].join(" ")
}

/** The init URL that applies only a pairing's fonts to a project. */
export function getApplyUrl(siteUrl: string, pairing: Pairing) {
  const params = new URLSearchParams({
    font: pairing.body,
    ...getPairingLook(pairing),
    only: "font",
  })
  return `${siteUrl}/init?${params.toString()}`
}

export function getApplyCommand(siteUrl: string, pairing: Pairing) {
  return `npx ${CLI_PACKAGE} apply "${getApplyUrl(siteUrl, pairing)}" --only font`
}

/** The fonts a pairing installs: the text's, then the headings' if any. */
export function getInstalledFonts({ heading, body }: Pairing): Typeface[] {
  const text = TYPEFACE_INSTALL_FONT[body]
  const headingFont = getInstallHeadingFont(text, heading)
  return headingFont === "inherit" || !isTypeface(headingFont)
    ? [text]
    : [text, headingFont]
}

/** One sentence on what a pairing is, for the code dialog and the prompt. */
export function describePairing({ heading, body }: Pairing) {
  const headingLabel = getTypefaceLabel(heading)
  const bodyLabel = getTypefaceLabel(body)
  return heading === body
    ? `${bodyLabel} for headings and text`
    : `${headingLabel} for headings, ${bodyLabel} for text`
}

/** Instructions an agent can follow in a project that uses Fabricator UI. */
export function getAgentPrompt(siteUrl: string, pairing: Pairing) {
  const usesSystem = pairing.heading === "sf-pro" || pairing.body === "sf-pro"
  return [
    `Set this project's fonts to ${describePairing(pairing)}, with Fabricator UI.`,
    "",
    `1. Run \`${getApplyCommand(siteUrl, pairing)}\`. It installs the fonts and points --font-sans (text) and --font-heading (headings) at them, and changes nothing else.`,
    "2. Draw headings with the Text component's h1–h4 or the type-h1 … type-h4 utilities: they use font-heading. h5, h6 and the text styles (lg, base, sm, xs) use the text font.",
    "3. Leave letter-spacing to the type scale: it tracks each style for its face.",
    ...(usesSystem
      ? [
          "4. SF Pro is the Apple system font. Apple devices draw it and track it by size, so its tracking variable is 0; other systems fall back to Inter.",
        ]
      : []),
    `${usesSystem ? 5 : 4}. Check a page with headings and long text in light and dark, at phone and desktop widths.`,
  ].join("\n")
}

/** A pairing other than the current one, from `random()` in [0, 1). */
export function shufflePairing(current: Pairing, random = Math.random) {
  const pairings = TYPEFACES.flatMap((heading) =>
    TYPEFACES.map((body) => ({ heading, body }))
  ).filter(
    ({ heading, body }) => heading !== current.heading || body !== current.body
  )
  return pairings[Math.floor(random() * pairings.length)]
}
