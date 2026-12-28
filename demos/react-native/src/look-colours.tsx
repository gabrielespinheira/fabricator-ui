import * as React from "react"
import { LinearGradient } from "expo-linear-gradient"
import { View } from "react-native"

import {
  ROLE_LIGHTNESS_RANGE,
  type RoleColor,
  roleLightness,
  roleLiterals,
  roleMaxChroma,
  roleStrength,
  sameRoleColor,
} from "@/registry/fabricator/color-roles"
import {
  ROLE_PRESETS,
  SURFACE_PRESETS,
} from "@/registry/fabricator/look-presets"
import { resolveNativeColor } from "@/registry/fabricator/native-theme"
import {
  NEUTRAL_TINT,
  oklchToHex,
  sameTint,
  surfaceLadder,
  surfaceMaxChroma,
  type SurfaceTint,
  tintToHex,
} from "@/registry/fabricator/surface-tint"
import { DisclosurePanel } from "@/registry/native/ui/collapsible"
import { Slider } from "@/registry/native/ui/slider"
import { Text } from "@/registry/native/ui/text"

import { LookField, LookStrip, LookSwatch } from "./look-choices"
import { customPrimary, customSurface } from "./look-model"
import { useThemeSettings } from "./theme"

type Stops = [string, string, ...string[]]

const HALVES = [0, 0.5, 0.5, 1] as const
const RAINBOW: Stops = ["#f43f5e", "#f59e0b", "#22c55e", "#3b82f6", "#a855f7"]

/** Evenly spaced colours from `at(0)` to `at(1)`. */
function gradient(steps: number, at: (share: number) => string) {
  return Array.from({ length: steps }, (_, index) =>
    at(index / (steps - 1))
  ) as Stops
}

const HUE_TRACK = gradient(13, (share) => oklchToHex(0.72, 0.12, share * 360))

function Gradient({
  colors,
  isDiagonal = false,
  locations,
}: {
  colors: Stops
  isDiagonal?: boolean
  locations?: readonly [number, number, ...number[]]
}) {
  return (
    <LinearGradient
      colors={colors}
      locations={locations}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: isDiagonal ? 1 : 0 }}
      style={{ position: "absolute", inset: 0 }}
    />
  )
}

/** Opens the sliders. While it is chosen, a dot shows the colour they make. */
function CustomSwatch({
  label,
  shape,
  color,
  isSelected,
  onPress,
}: {
  label: string
  shape: "circle" | "square"
  color: string
  isSelected: boolean
  onPress: () => void
}) {
  return (
    <LookSwatch
      label={label}
      shape={shape}
      isSelected={isSelected}
      onPress={onPress}
    >
      <Gradient colors={RAINBOW} isDiagonal />
      {isSelected ? (
        <View
          className="size-4 rounded-full border-2 border-white"
          style={{ backgroundColor: color }}
        />
      ) : null}
    </LookSwatch>
  )
}

function Channel({
  label,
  value,
  unit = "%",
  min = 0,
  max = 100,
  track,
  onChange,
}: {
  label: string
  value: number
  unit?: string
  min?: number
  max?: number
  track: Stops
  onChange: (value: number) => void
}) {
  const rounded = Math.round(value)
  return (
    <View className="h-11 flex-row items-center gap-(--density-12)">
      <Text variant="sm" tone="muted" className="w-18">
        {label}
      </Text>
      <View className="flex-1 justify-center">
        <View className="absolute inset-x-0 h-[calc(var(--density-icon-14)+2px)] overflow-hidden rounded-full">
          <Gradient colors={track} />
        </View>
        <Slider
          accessibilityLabel={label}
          value={rounded}
          min={min}
          max={max}
          onValueChange={(next) => {
            if (typeof next === "number") onChange(next)
          }}
        />
      </View>
      <Text variant="sm" tabular className="w-11 text-right">
        {rounded}
        {unit}
      </Text>
    </View>
  )
}

/** The primary colour: a preset, or Custom with any hue, strength and lightness. */
export function PrimaryField() {
  const { look, setLook, theme } = useThemeSettings()
  const color = look.colors.primary
  const lightness = roleLightness(color)
  const strength = roleStrength(color)
  // Custom holds while the sliders pass over a preset, and lets go once
  // something else sets the colour: a preset, Shuffle or a link.
  const [custom, setCustom] = React.useState<RoleColor>()
  const selected = ROLE_PRESETS.primary.findIndex((preset) =>
    sameRoleColor(preset.color, color)
  )
  const isCustom = selected < 0 || custom === color

  // The fill a primary button has in the current theme.
  const fill = React.useCallback(
    (color: RoleColor) =>
      resolveNativeColor(roleLiterals("primary", theme.mode, color).primary),
    [theme.mode]
  )
  const presets = React.useMemo(
    () =>
      ROLE_PRESETS.primary.map((preset) => ({
        ...preset,
        fill: fill(preset.color),
      })),
    [fill]
  )

  function setPrimary(primary: RoleColor) {
    setLook({ ...look, colors: { ...look.colors, primary } })
  }
  function change(patch: Parameters<typeof customPrimary>[1]) {
    const next = customPrimary(color, patch)
    setCustom(next)
    setPrimary(next)
  }

  return (
    <LookField
      label="Primary"
      value={isCustom ? "Custom" : presets[selected]?.label}
    >
      <View>
        <LookStrip
          label="Primary colour"
          count={presets.length + 1}
          selectedIndex={isCustom ? 0 : selected + 1}
        >
          <CustomSwatch
            key="custom"
            label="Custom primary colour"
            shape="circle"
            color={fill(color)}
            isSelected={isCustom}
            onPress={() => {
              // From a neutral, start on a hue so the sliders move something.
              if (strength > 0) setCustom(color)
              else
                change({
                  hue: color.hue || 260,
                  strength: 0.6,
                  lightness: 0.56,
                })
            }}
          />
          {presets.map((preset, index) => (
            <LookSwatch
              key={preset.value}
              label={`Primary colour: ${preset.label}`}
              shape="circle"
              color={preset.fill}
              isSelected={!isCustom && index === selected}
              onPress={() => {
                setCustom(undefined)
                setPrimary(preset.color)
              }}
            />
          ))}
        </LookStrip>
        <DisclosurePanel isOpen={isCustom} className="pt-(--density-8)">
          <Channel
            label="Hue"
            value={color.hue}
            unit="°"
            max={359}
            track={HUE_TRACK}
            onChange={(hue) => change({ hue })}
          />
          <Channel
            label="Strength"
            value={strength * 100}
            track={gradient(5, (share) =>
              fill({
                hue: color.hue,
                chroma: share * roleMaxChroma(color.hue, lightness),
                lightness,
              })
            )}
            onChange={(value) => change({ strength: value / 100 })}
          />
          <Channel
            label="Lightness"
            value={lightness * 100}
            min={ROLE_LIGHTNESS_RANGE[0] * 100}
            max={ROLE_LIGHTNESS_RANGE[1] * 100}
            track={gradient(7, (share) => {
              const [from, to] = ROLE_LIGHTNESS_RANGE
              const at = from + (to - from) * share
              return oklchToHex(
                at,
                strength * roleMaxChroma(color.hue, at),
                color.hue
              )
            })}
            onChange={(value) => change({ lightness: value / 100 })}
          />
        </DisclosurePanel>
      </View>
    </LookField>
  )
}

/** A tint's light page beside its dark one: alone, most light pages look white. */
function pages(tint: SurfaceTint): Stops {
  const light = resolveNativeColor(surfaceLadder("light", tint)[0])
  const dark = resolveNativeColor(surfaceLadder("dark", tint)[0])
  return [light, light, dark, dark]
}

const SURFACES = SURFACE_PRESETS.map((preset) => ({
  ...preset,
  pages: pages(preset.tint),
}))

/** The tint of every surface: a preset, or Custom with any hue and strength. */
export function SurfaceField() {
  const { look, setLook } = useThemeSettings()
  const tint = look.surface
  const strength = tint.chroma / surfaceMaxChroma(tint.hue)
  const [custom, setCustom] = React.useState<SurfaceTint>()
  const selected = SURFACES.findIndex((preset) => sameTint(preset.tint, tint))
  const isCustom = selected < 0 || custom === tint

  function change(patch: Parameters<typeof customSurface>[1]) {
    const surface = customSurface(tint, patch)
    setCustom(surface)
    setLook({ ...look, surface })
  }

  return (
    <LookField
      label="Surface"
      value={isCustom ? "Custom" : SURFACES[selected]?.label}
    >
      <View>
        <LookStrip
          label="Surface tint"
          count={SURFACES.length + 1}
          selectedIndex={isCustom ? 0 : selected + 1}
        >
          <CustomSwatch
            key="custom"
            label="Custom surface tint"
            shape="square"
            color={tintToHex(tint)}
            isSelected={isCustom}
            onPress={() => {
              if (strength > 0) setCustom(tint)
              else change({ hue: tint.hue || 260, strength: 0.6 })
            }}
          />
          {SURFACES.map((preset, index) => (
            <LookSwatch
              key={preset.value}
              label={`Surface: ${preset.label}`}
              shape="square"
              isSelected={!isCustom && index === selected}
              onPress={() => {
                setCustom(undefined)
                setLook({ ...look, surface: preset.tint })
              }}
            >
              <Gradient colors={preset.pages} locations={HALVES} isDiagonal />
            </LookSwatch>
          ))}
        </LookStrip>
        <DisclosurePanel isOpen={isCustom} className="pt-(--density-8)">
          <Channel
            label="Hue"
            value={tint.hue}
            unit="°"
            max={359}
            track={HUE_TRACK}
            onChange={(hue) => change({ hue })}
          />
          <Channel
            label="Strength"
            value={strength * 100}
            track={[
              tintToHex(NEUTRAL_TINT),
              tintToHex({ hue: tint.hue, chroma: surfaceMaxChroma(tint.hue) }),
            ]}
            onChange={(value) => change({ strength: value / 100 })}
          />
        </DisclosurePanel>
      </View>
    </LookField>
  )
}
