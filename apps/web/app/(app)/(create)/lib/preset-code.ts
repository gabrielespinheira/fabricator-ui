import { type DesignSystemConfig } from "@/registry/config"
import { encodePreset, type PresetConfig } from "@/registry/preset"

type PresetCodeConfig = Pick<
  DesignSystemConfig,
  | "style"
  | "baseColor"
  | "theme"
  | "chartColor"
  | "iconLibrary"
  | "font"
  | "fontHeading"
  | "radius"
  | "menuAccent"
  | "menuColor"
>

export function getPresetCode(config: PresetCodeConfig) {
  const presetConfig: Partial<PresetConfig> = {
    style: config.style,
    baseColor: config.baseColor as PresetConfig["baseColor"],
    theme: config.theme as PresetConfig["theme"],
    chartColor: config.chartColor as PresetConfig["chartColor"],
    iconLibrary: config.iconLibrary,
    font: config.font as PresetConfig["font"],
    fontHeading: config.fontHeading as PresetConfig["fontHeading"],
    radius: config.radius,
    menuAccent: config.menuAccent,
    menuColor: config.menuColor,
  }

  return encodePreset(presetConfig)
}
