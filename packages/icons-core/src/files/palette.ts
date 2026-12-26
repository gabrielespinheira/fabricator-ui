/**
 * The ten hues of the Files icons. Each clears 3:1 against the light and dark
 * page (files.test.ts), so an icon reads without its label's help. They ship as
 * `--file-icon-<hue>`, which a project can override.
 */
export const FILE_PALETTE = {
  gray: { light: "#7f848d", dark: "#a0a5ae" },
  red: { light: "#f4586b", dark: "#fe6273" },
  orange: { light: "#ec6629", dark: "#fe8959" },
  yellow: { light: "#ca7e02", dark: "#ffb258" },
  green: { light: "#34a341", dark: "#6bd672" },
  seafoam: { light: "#0aa27f", dark: "#4cd2ab" },
  teal: { light: "#0e98d8", dark: "#4bbdfe" },
  blue: { light: "#5c89ff", dark: "#7099ff" },
  purple: { light: "#a375f9", dark: "#b18bff" },
  magenta: { light: "#e75ba7", dark: "#fb6db8" },
}

export type FileHue = keyof typeof FILE_PALETTE
