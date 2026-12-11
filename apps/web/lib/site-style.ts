import { FABRICATOR_STYLES } from "@/registry/fabricator"

// The style the website renders, so previews and code match what
// `fabricator-ui add` installs. Docs previews, the blocks gallery and block
// screenshots all use it.
export const SITE_STYLE = FABRICATOR_STYLES[0].name

export const SITE_STYLE_NAME = `base-${SITE_STYLE}` as const

// The same look on UI SDK, for the docs' Base option (components/base-preview).
export const UI_SDK_STYLE_NAME = `ui-sdk-${SITE_STYLE}` as const

// Styles rendered from raw base sources (placeholders resolved by the
// `.style-<name>` rules in app/style-registry.css) instead of compiled output.
export function getRawStyleClass(styleName: string) {
  const match = /^(base)-(.+)$/.exec(styleName)
  return match && match[2] === SITE_STYLE ? `style-${match[2]}` : null
}
