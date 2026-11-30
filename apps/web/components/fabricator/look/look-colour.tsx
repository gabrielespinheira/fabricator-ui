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
import { roleToHex, sameRoleColor } from "@/registry/fabricator/color-roles"
import { sameTint, tintToHex } from "@/registry/fabricator/surface-tint"
import {
  FluidHoverHighlight,
  useFluidHover,
  useMergedRef,
} from "@/styles/base-fabricator/lib/fluid-hover"
import {
  ColorPicker,
  ColorSwatch,
} from "@/styles/base-fabricator/ui/color-picker"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/styles/base-fabricator/ui/popover"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/styles/base-fabricator/ui/tooltip"

import { LookChoices, LookField } from "./look-choices"
import { getPrimaryFromPicker } from "./picked-color"

const RAINBOW =
  "conic-gradient(from 0deg, #f43f5e, #f59e0b, #eab308, #22c55e, #06b6d4, #3b82f6, #8b5cf6, #ec4899, #f43f5e)"

/**
 * One choice from a row of the colour picker's swatches, with one highlight
 * gliding between them. `children` adds tiles after the presets.
 */
function SwatchGroup({
  label,
  value,
  options,
  onValueChange,
  className,
  children,
}: {
  label: string
  value: string | undefined
  options: { value: string; label: string; hex: string }[]
  onValueChange: (value: string) => void
  className?: string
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
      className={cn("relative isolate flex flex-wrap", className)}
      {...fluid.props}
    >
      <FluidHoverHighlight hover={fluid.hover} />
      {options.map((option) => (
        <Tooltip key={option.value}>
          <TooltipTrigger
            render={
              <ColorSwatch
                color={option.hex}
                selected={option.value === value}
                aria-label={option.label}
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

const PRIMARY_OPTIONS = ROLE_PRESETS.primary.map(({ value, label, color }) => ({
  value,
  label,
  color,
  hex: roleToHex(color),
}))

const SURFACE_OPTIONS = SURFACE_PRESETS.map(({ value, label, tint }) => ({
  value,
  label,
  hex: tintToHex(tint),
}))

// The presets, then a rainbow that opens the colour picker for any hue. A
// picked colour sets the primary role's hue and strength; the role keeps its
// lightness, so every fill and state stays readable in both themes. A colour
// outside `presets` shows on the rainbow, as a picked one does.
export function PrimarySwatches({
  presets,
  className,
}: {
  /** The presets to offer, in order; every one when left out. */
  presets?: readonly string[]
  className?: string
}) {
  const [colors, setColors] = useSiteSetting("colors")
  const [isPickerOpen, setIsPickerOpen] = React.useState(false)
  const options = presets
    ? PRIMARY_OPTIONS.filter(({ value }) => presets.includes(value))
    : PRIMARY_OPTIONS
  const preset = options.find(({ color }) =>
    sameRoleColor(color, colors.primary)
  )
  const primaryHex = roleToHex(colors.primary)
  const isCustom = !preset

  return (
    <SwatchGroup
      label="Primary colour"
      value={preset?.value}
      options={options}
      className={className}
      onValueChange={(next) => {
        const chosen = options.find(({ value }) => value === next)
        if (chosen) setColors({ ...colors, primary: chosen.color })
      }}
    >
      <Popover open={isPickerOpen} onOpenChange={setIsPickerOpen}>
        <Tooltip>
          <TooltipTrigger
            render={
              <PopoverTrigger
                data-slot="color-picker-swatch"
                aria-label={
                  isCustom ? "Custom colour, change it" : "Pick any colour"
                }
                aria-pressed={isCustom}
                className="relative size-(--density-32) shrink-0 cursor-pointer rounded-(--radius-control) p-(--density-4) outline-none before:absolute before:inset-0.5 before:rounded-[calc(var(--radius-control)-2px)] before:bg-foreground before:opacity-0 before:transition-opacity before:duration-feedback before:ease-feedback focus-visible:ring-1 focus-visible:ring-focus-ring aria-pressed:before:opacity-100"
              />
            }
          >
            <span
              aria-hidden="true"
              style={{ backgroundImage: RAINBOW }}
              className="relative flex size-full items-center justify-center rounded-(--radius-inner)"
            >
              {isCustom ? (
                <span
                  style={{ backgroundColor: primaryHex }}
                  className="size-2.5 rounded-full ring-2 ring-white"
                />
              ) : null}
            </span>
          </TooltipTrigger>
          <TooltipContent>Any colour</TooltipContent>
        </Tooltip>
        <PopoverContent align="start" className="w-auto p-2">
          {/* Uncontrolled, so the picker's thumb follows the pointer while the
              role takes only the hue and strength. */}
          <ColorPicker
            size="sm"
            defaultValue={primaryHex}
            onValueChange={(_, color) =>
              setColors({
                ...colors,
                primary: getPrimaryFromPicker(color.oklch),
              })
            }
          />
        </PopoverContent>
      </Popover>
    </SwatchGroup>
  )
}

function PrimaryField() {
  const [colors] = useSiteSetting("colors")
  const preset = ROLE_PRESETS.primary.find(({ color }) =>
    sameRoleColor(color, colors.primary)
  )

  return (
    <LookField label="Primary" value={preset?.label ?? "Custom"}>
      <PrimarySwatches className="-m-(--density-4)" />
    </LookField>
  )
}

function SurfaceField() {
  const [surface, setSurface] = useSiteSetting("surface")
  const preset = SURFACE_PRESETS.find(({ tint }) => sameTint(tint, surface))

  return (
    <LookField label="Surface" value={preset?.label ?? "Custom"}>
      <SwatchGroup
        label="Surface tint"
        className="-m-(--density-4)"
        value={preset?.value}
        options={SURFACE_OPTIONS}
        onValueChange={(next) => {
          const chosen = SURFACE_PRESETS.find(({ value }) => value === next)
          if (chosen) setSurface(chosen.tint)
        }}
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

function ThemeField() {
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
      <LookField label="Primary">
        <SwatchPlaceholder count={11} />
      </LookField>
      <LookField label="Surface">
        <SwatchPlaceholder count={8} />
      </LookField>
      <LookField label="Theme">
        <span aria-hidden="true" className="block h-9 rounded-lg bg-active" />
      </LookField>
    </>
  )
}

function SwatchPlaceholder({ count }: { count: number }) {
  return (
    <div aria-hidden="true" className="-m-(--density-4) flex flex-wrap">
      {Array.from({ length: count }, (_, index) => (
        <span key={index} className="size-(--density-32) p-(--density-4)">
          <span className="block size-full rounded-(--radius-inner) bg-active" />
        </span>
      ))}
    </div>
  )
}
