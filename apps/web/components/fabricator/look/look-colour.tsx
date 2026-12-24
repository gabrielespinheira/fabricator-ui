"use client"

import * as React from "react"
import { MonitorIcon, MoonIcon, SunIcon } from "@fabricator-ui/icons"
import { cn } from "cn"
import { useTheme } from "next-themes"

import {
  ROLE_PRESETS,
  SURFACE_PRESETS,
  useSiteSetting,
} from "@/lib/site-settings"
import { useHydrated } from "@/hooks/use-hydrated"
import {
  GradientSlider,
  HUE_TRACK,
  roleStrengthTrack,
  SliderRow,
  surfaceStrengthTrack,
} from "@/components/foundations/picker-parts"
import {
  normalizeRoleColor,
  roleMaxChroma,
  roleStrength,
  sameRoleColor,
} from "@/registry/fabricator/color-roles"
import {
  normalizeTint,
  sameTint,
  SURFACE_MAX_CHROMA,
} from "@/registry/fabricator/surface-tint"
import {
  FluidHoverHighlight,
  useFluidHover,
  useMergedRef,
} from "@/styles/base-fabricator/lib/fluid-hover"
import { ColorSwatch } from "@/styles/base-fabricator/ui/color-picker"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/styles/base-fabricator/ui/tooltip"

import { LookChoices, LookField } from "./look-choices"
import { primarySwatch, surfaceSwatch } from "./swatch-colors"

type Swatch = ReturnType<typeof primarySwatch>

const RAINBOW =
  "conic-gradient(from 0deg, #f43f5e, #f59e0b, #eab308, #22c55e, #06b6d4, #3b82f6, #8b5cf6, #ec4899, #f43f5e)"

// Tiles share the row, at least a control tall, and wrap when it is narrow.
const SWATCH_GROUP_CLASS_NAME =
  "relative isolate -m-(--density-4) grid grid-cols-[repeat(auto-fit,minmax(var(--density-40),1fr))]"
const SWATCH_CLASS_NAME = "h-(--density-40) w-full"

// Where Custom starts from a neutral choice, so the sliders move something.
const CUSTOM_HUE = 260
const CUSTOM_STRENGTH = 0.6

/**
 * One choice from a row of swatches, with one highlight gliding between
 * them. `children` adds tiles after the presets.
 */
function SwatchGroup({
  label,
  value,
  options,
  onValueChange,
  children,
}: {
  label: string
  value: string | undefined
  options: { value: string; label: string; swatch: Swatch }[]
  onValueChange: (value: string) => void
  children?: React.ReactNode
}) {
  const fluid = useFluidHover<HTMLDivElement>({
    items: "[data-slot=color-picker-swatch]",
    axis: "xy",
    gapClick: false,
  })
  const ref = useMergedRef(fluid.attach)

  return (
    <div
      ref={ref}
      role="group"
      aria-label={label}
      className={SWATCH_GROUP_CLASS_NAME}
      {...fluid.props}
    >
      <FluidHoverHighlight hover={fluid.hover} />
      {options.map((option) => (
        <Tooltip key={option.value}>
          <TooltipTrigger
            render={
              <ColorSwatch
                color={option.swatch.color}
                style={option.swatch.style}
                selected={option.value === value}
                aria-label={option.label}
                className={cn(SWATCH_CLASS_NAME, option.swatch.className)}
                onClick={() => onValueChange(option.value)}
              />
            }
          />
          <TooltipContent>{option.label}</TooltipContent>
        </Tooltip>
      ))}
      {children}
    </div>
  )
}

/**
 * The last tile: a rainbow that opens the hue and strength sliders. While it
 * is chosen, a dot in its middle shows the colour they make.
 */
function CustomSwatch({
  label,
  isSelected,
  swatch,
  onClick,
}: {
  label: string
  isSelected: boolean
  swatch: Swatch
  onClick: () => void
}) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <button
            type="button"
            data-slot="color-picker-swatch"
            aria-label={label}
            aria-pressed={isSelected}
            onClick={onClick}
            className={cn(
              "relative shrink-0 cursor-pointer rounded-(--radius-control) p-(--density-4) outline-none before:absolute before:inset-0.5 before:rounded-[calc(var(--radius-control)-2px)] before:bg-foreground before:opacity-0 before:transition-opacity before:duration-feedback before:ease-feedback focus-visible:ring-1 focus-visible:ring-focus-ring focus-visible:ring-inset aria-pressed:before:opacity-100",
              SWATCH_CLASS_NAME
            )}
          />
        }
      >
        <span
          aria-hidden="true"
          style={{ backgroundImage: RAINBOW }}
          className="relative flex size-full items-center justify-center rounded-(--radius-inner)"
        >
          <span
            style={swatch.style}
            className={cn(
              swatch.className,
              "size-3 rounded-full bg-(--swatch) ring-2 ring-white transition-[scale,opacity] duration-feedback ease-feedback",
              !isSelected && "scale-50 opacity-0"
            )}
          />
        </span>
      </TooltipTrigger>
      <TooltipContent>Custom</TooltipContent>
    </Tooltip>
  )
}

/**
 * Hue and strength, the same two numbers the Colors page sets. They open
 * under the swatches while Custom is chosen.
 */
function CustomSliders({
  label,
  isOpen,
  hue,
  strength,
  strengthTrack,
  onHueChange,
  onStrengthChange,
}: {
  label: string
  isOpen: boolean
  hue: number
  /** From 0 to 1. */
  strength: number
  strengthTrack: string
  onHueChange: (hue: number) => void
  onStrengthChange: (strength: number) => void
}) {
  return (
    <div
      role="group"
      aria-label={label}
      inert={!isOpen}
      className={cn(
        "grid transition-[grid-template-rows,opacity] duration-move ease-move",
        isOpen ? "grid-rows-[1fr]" : "grid-rows-[0fr] opacity-0"
      )}
    >
      <div className="min-h-0 overflow-hidden">
        <div className="flex flex-col gap-3 pt-2 pb-1">
          <SliderRow label="Hue" value={`${Math.round(hue)}°`}>
            {(labelId) => (
              <GradientSlider
                aria-labelledby={labelId}
                value={[Math.round(hue)]}
                min={0}
                max={359}
                step={1}
                onValueChange={(value) =>
                  onHueChange(Array.isArray(value) ? value[0] : value)
                }
                track={HUE_TRACK}
              />
            )}
          </SliderRow>
          <SliderRow label="Strength" value={`${Math.round(strength * 100)}%`}>
            {(labelId) => (
              <GradientSlider
                aria-labelledby={labelId}
                value={[Math.round(strength * 100)]}
                min={0}
                max={100}
                step={1}
                onValueChange={(value) =>
                  onStrengthChange(
                    (Array.isArray(value) ? value[0] : value) / 100
                  )
                }
                track={strengthTrack}
              />
            )}
          </SliderRow>
        </div>
      </div>
    </div>
  )
}

const PRIMARY_OPTIONS = ROLE_PRESETS.primary.map(({ value, label, color }) => ({
  value,
  label,
  color,
  swatch: primarySwatch(color),
}))

const SURFACE_OPTIONS = SURFACE_PRESETS.map(({ value, label, tint }) => ({
  value,
  label,
  swatch: surfaceSwatch(tint),
}))

/**
 * The primary colour: the presets, or Custom with any hue and a strength. The
 * role keeps its own lightness, so every fill and state stays readable in
 * both themes; strength is a share of the most chroma the hue can hold.
 */
export function PrimaryField() {
  const [colors, setColors] = useSiteSetting("colors")
  const color = colors.primary
  const preset = PRIMARY_OPTIONS.find((option) =>
    sameRoleColor(option.color, color)
  )
  // Custom stays chosen while the sliders land on a preset's values.
  const [isCustom, setIsCustom] = React.useState(!preset)
  const strength = roleStrength(color)
  // The server can't know the theme: draw light until hydrated.
  const { resolvedTheme } = useTheme()
  const isHydrated = useHydrated()
  const mode = isHydrated && resolvedTheme === "dark" ? "dark" : "light"

  function setPrimary(next: { hue: number; chroma: number }) {
    setColors({ ...colors, primary: normalizeRoleColor("primary", next) })
  }

  return (
    <LookField
      label="Primary"
      value={isCustom || !preset ? "Custom" : preset.label}
    >
      <SwatchGroup
        label="Primary colour"
        value={isCustom ? undefined : preset?.value}
        options={PRIMARY_OPTIONS}
        onValueChange={(next) => {
          const chosen = PRIMARY_OPTIONS.find(({ value }) => value === next)
          if (!chosen) return
          setIsCustom(false)
          setPrimary(chosen.color)
        }}
      >
        <CustomSwatch
          label="Custom primary colour"
          isSelected={isCustom || !preset}
          swatch={primarySwatch(color)}
          onClick={() => {
            setIsCustom(true)
            if (strength > 0) return
            const hue = color.hue || CUSTOM_HUE
            setPrimary({ hue, chroma: CUSTOM_STRENGTH * roleMaxChroma(hue) })
          }}
        />
      </SwatchGroup>
      <CustomSliders
        label="Custom primary colour"
        isOpen={isCustom || !preset}
        hue={color.hue}
        strength={strength}
        strengthTrack={roleStrengthTrack(color.hue, mode)}
        // Strength holds as the hue moves: each hue has its own maximum.
        onHueChange={(hue) =>
          setPrimary({ hue, chroma: strength * roleMaxChroma(hue) })
        }
        onStrengthChange={(share) =>
          setPrimary({
            hue: color.hue,
            chroma: share * roleMaxChroma(color.hue),
          })
        }
      />
    </LookField>
  )
}

/** The tint of every surface: the presets, or Custom with any hue and a strength. */
export function SurfaceField() {
  const [surface, setSurface] = useSiteSetting("surface")
  const preset = SURFACE_PRESETS.find(({ tint }) => sameTint(tint, surface))
  const [isCustom, setIsCustom] = React.useState(!preset)

  function setTint(next: { hue: number; chroma: number }) {
    setSurface(normalizeTint(next))
  }

  return (
    <LookField
      label="Surface"
      value={isCustom || !preset ? "Custom" : preset.label}
    >
      <SwatchGroup
        label="Surface tint"
        value={isCustom ? undefined : preset?.value}
        options={SURFACE_OPTIONS}
        onValueChange={(next) => {
          const chosen = SURFACE_PRESETS.find(({ value }) => value === next)
          if (!chosen) return
          setIsCustom(false)
          setTint(chosen.tint)
        }}
      >
        <CustomSwatch
          label="Custom surface tint"
          isSelected={isCustom || !preset}
          swatch={surfaceSwatch(surface)}
          onClick={() => {
            setIsCustom(true)
            if (surface.chroma > 0) return
            setTint({
              hue: surface.hue || CUSTOM_HUE,
              chroma: CUSTOM_STRENGTH * SURFACE_MAX_CHROMA,
            })
          }}
        />
      </SwatchGroup>
      <CustomSliders
        label="Custom surface tint"
        isOpen={isCustom || !preset}
        hue={surface.hue}
        strength={surface.chroma / SURFACE_MAX_CHROMA}
        strengthTrack={surfaceStrengthTrack(surface.hue)}
        onHueChange={(hue) => setTint({ ...surface, hue })}
        onStrengthChange={(share) =>
          setTint({ ...surface, chroma: share * SURFACE_MAX_CHROMA })
        }
      />
    </LookField>
  )
}

const THEMES = [
  { value: "light", label: "Light", preview: <SunIcon /> },
  { value: "system", label: "System", preview: <MonitorIcon /> },
  { value: "dark", label: "Dark", preview: <MoonIcon /> },
] as const

type ThemeSetting = (typeof THEMES)[number]["value"]

/** Light, dark or the system's. */
export function ThemeField() {
  const { theme, setTheme } = useTheme()
  const value: ThemeSetting =
    THEMES.find((option) => option.value === theme)?.value ?? "system"

  return (
    <LookField label="Theme">
      <LookChoices
        label="Theme"
        layout="inline"
        className="grid-cols-3"
        value={value}
        onValueChange={setTheme}
        options={THEMES}
      />
    </LookField>
  )
}

/** Primary, surface and theme. Renders after hydration: the settings live in localStorage. */
export function LookColourFields() {
  return (
    <>
      <PrimaryField />
      <SurfaceField />
      <ThemeField />
    </>
  )
}

/** The colour fields' shape while the settings load. */
export function LookColourPlaceholder() {
  return (
    <>
      {/* The closed sliders below each row still take the field's gap. */}
      <LookField label="Primary">
        <SwatchPlaceholder count={11} />
        <span aria-hidden="true" />
      </LookField>
      <LookField label="Surface">
        <SwatchPlaceholder count={9} />
        <span aria-hidden="true" />
      </LookField>
      <LookField label="Theme">
        <span aria-hidden="true" className="block h-9 rounded-lg bg-active" />
      </LookField>
    </>
  )
}

function SwatchPlaceholder({ count }: { count: number }) {
  return (
    <div aria-hidden="true" className={SWATCH_GROUP_CLASS_NAME}>
      {Array.from({ length: count }, (_, index) => (
        <span key={index} className="h-(--density-40) p-(--density-4)">
          <span className="block size-full rounded-(--radius-inner) bg-active" />
        </span>
      ))}
    </div>
  )
}
