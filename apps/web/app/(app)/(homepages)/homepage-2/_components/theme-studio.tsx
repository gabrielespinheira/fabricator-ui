"use client"

import * as React from "react"
import Link from "next/link"
import { ArrowRightIcon, MoonIcon, SunIcon } from "@fabricator-ui/icons"

import { cn } from "@/lib/utils"
import {
  RoleSwatch,
  Segmented,
  TintSwatch,
} from "@/components/fabricator/site-settings"
import { getShapeStyle } from "@/components/foundations/radius-demos"
import { THEME_VARS } from "@/components/foundations/theme-vars"
import {
  DENSITY_OPTIONS,
  ROLE_PRESETS,
  SURFACE_PRESETS,
} from "@/registry/fabricator/look-presets"
import {
  MOTION_SPEED_NAMES,
  type MotionSpeedName,
} from "@/registry/fabricator/motion"
import { type RadiusShape } from "@/registry/fabricator/radius"
import { DensityProvider } from "@/styles/base-fabricator/ui/density"
import { getBrandVars } from "@/app/(app)/features/_lib/branding"

import { StudioCollage } from "./studio-collage"

type Mode = keyof typeof THEME_VARS
type Density = (typeof DENSITY_OPTIONS)[number]["value"]

const BRANDS = ROLE_PRESETS.primary.filter((preset) =>
  ["neutral", "blue", "violet", "pink", "orange", "green", "teal"].includes(
    preset.value
  )
)

const SURFACES = SURFACE_PRESETS.filter((preset) =>
  ["neutral", "slate", "sand", "sage", "plum"].includes(preset.value)
)

const SHAPES: { value: RadiusShape; label: string }[] = [
  { value: "rounded", label: "Rounded" },
  { value: "squircle", label: "Squircle" },
  { value: "pill", label: "Pill" },
]

const MOTION_LABELS: Record<MotionSpeedName, string> = {
  instant: "Instant",
  snappy: "Snappy",
  default: "Default",
  smooth: "Smooth",
}

// Fastest first, as a speed control reads.
const MOTION_OPTIONS = [...MOTION_SPEED_NAMES]
  .reverse()
  .map((value) => ({ value, label: MOTION_LABELS[value] }))

const MODE_OPTIONS: { value: Mode; label: string; icon: React.ReactNode }[] = [
  { value: "light", label: "Light", icon: <SunIcon /> },
  { value: "dark", label: "Dark", icon: <MoonIcon /> },
]

// The options only offer listed presets, so a miss is a bug.
function findPreset<T extends { value: string }>(presets: T[], value: string) {
  const preset = presets.find((option) => option.value === value)
  if (!preset) throw new Error(`Unknown preset: ${value}`)
  return preset
}

function Control({
  label,
  children,
}: {
  label: string
  children: React.ReactNode
}) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <span className="text-[12px] text-muted-foreground">{label}</span>
      <div className="scrollbar-hide overflow-x-auto">{children}</div>
    </div>
  )
}

export function ThemeStudio() {
  const [brand, setBrand] = React.useState("violet")
  const [surface, setSurface] = React.useState("slate")
  const [shape, setShape] = React.useState<RadiusShape>("squircle")
  const [density, setDensity] = React.useState<Density>("default")
  const [motion, setMotion] = React.useState<MotionSpeedName>("smooth")
  const [mode, setMode] = React.useState<Mode>("light")

  const primary = findPreset(BRANDS, brand)
  const tint = findPreset(SURFACES, surface)

  return (
    <div className="grid overflow-hidden rounded-[28px] bg-surface-2 shadow-surface-2 lg:grid-cols-[19.5rem_minmax(0,1fr)]">
      <div className="flex flex-col gap-5 p-5 sm:p-6">
        <div className="flex flex-col gap-1">
          <span className="text-[14px] font-medium">Your look</span>
          <span className="text-[13px] text-muted-foreground">
            Every component follows, in light and dark.
          </span>
        </div>
        <Control label="Brand colour">
          <Segmented
            label="Brand colour"
            value={brand}
            onValueChange={setBrand}
            options={BRANDS.map((preset) => ({
              value: preset.value,
              label: preset.label,
              icon: <RoleSwatch color={preset.color} />,
            }))}
          />
        </Control>
        <Control label="Surfaces">
          <Segmented
            label="Surface tint"
            value={surface}
            onValueChange={setSurface}
            options={SURFACES.map((preset) => ({
              value: preset.value,
              label: preset.label,
              icon: <TintSwatch tint={preset.tint} />,
            }))}
          />
        </Control>
        <Control label="Corners">
          <Segmented
            label="Corners"
            value={shape}
            onValueChange={setShape}
            options={SHAPES}
          />
        </Control>
        <Control label="Density">
          <Segmented
            label="Density"
            value={density}
            onValueChange={setDensity}
            options={DENSITY_OPTIONS}
          />
        </Control>
        <Control label="Motion">
          <Segmented
            label="Motion"
            value={motion}
            onValueChange={setMotion}
            options={MOTION_OPTIONS}
          />
        </Control>
        <Control label="Theme">
          <Segmented
            label="Theme"
            value={mode}
            onValueChange={setMode}
            options={MODE_OPTIONS}
          />
        </Control>
        <Link
          href="/create"
          className="group/link mt-auto flex w-fit items-center gap-1.5 rounded-md text-[13px] font-medium outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
        >
          Start a project with this look
          <ArrowRightIcon
            aria-hidden="true"
            className="size-4 transition-transform duration-feedback ease-feedback group-hover/link:translate-x-0.5"
          />
        </Link>
      </div>
      {/* The stage declares every theme token again for its own mode, so the
          brand, shape and density apply here only. */}
      <div
        data-theme-scene={mode}
        style={{
          ...THEME_VARS[mode],
          ...getShapeStyle(shape),
          ...getBrandVars(primary.color, tint.tint),
        }}
        className={cn(
          "min-w-0 bg-background p-4 text-foreground supports-[corner-shape:squircle]:[--radius-corner-scale:var(--radius-squircle-scale,1)] sm:p-6",
          mode === "dark" && "dark"
        )}
      >
        <DensityProvider density={density} data-motion={motion}>
          <StudioCollage />
        </DensityProvider>
      </div>
    </div>
  )
}
