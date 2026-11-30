"use client"

import * as React from "react"
import Link from "next/link"
import { ArrowRightIcon, XIcon } from "@fabricator-ui/icons"

import {
  ROLE_PRESETS,
  SURFACE_PRESETS,
  useSiteSetting,
} from "@/lib/site-settings"
import {
  SiteSettingsFields,
  useHydrated,
} from "@/components/fabricator/site-settings"
import { roleToHex, sameRoleColor } from "@/registry/fabricator/color-roles"
import { sameTint, tintToHex } from "@/registry/fabricator/surface-tint"
import {
  FluidHoverHighlight,
  useFluidHover,
  useMergedRef,
} from "@/styles/base-fabricator/lib/fluid-hover"
import { Button } from "@/styles/base-fabricator/ui/button"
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

import { getPrimaryFromPicker } from "../_lib/look"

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
  children,
}: {
  label: string
  value: string | undefined
  options: { value: string; label: string; hex: string }[]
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
      className="relative isolate -m-(--density-4) flex flex-wrap"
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
  hex: roleToHex(color),
}))

const SURFACE_OPTIONS = SURFACE_PRESETS.map(({ value, label, tint }) => ({
  value,
  label,
  hex: tintToHex(tint),
}))

// The presets, then a rainbow that opens the colour picker for any hue. A
// picked colour sets the primary role's hue and strength; the role keeps its
// lightness, so every fill and state stays readable in both themes.
function PrimaryPicker() {
  const [colors, setColors] = useSiteSetting("colors")
  const [isPickerOpen, setIsPickerOpen] = React.useState(false)
  const preset = ROLE_PRESETS.primary.find(({ color }) =>
    sameRoleColor(color, colors.primary)
  )
  const primaryHex = roleToHex(colors.primary)
  const isCustom = !preset

  return (
    <SwatchGroup
      label="Primary colour"
      value={preset?.value}
      options={PRIMARY_OPTIONS}
      onValueChange={(next) => {
        const chosen = ROLE_PRESETS.primary.find(({ value }) => value === next)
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

function SurfacePicker() {
  const [surface, setSurface] = useSiteSetting("surface")
  return (
    <SwatchGroup
      label="Surface tint"
      value={SURFACE_PRESETS.find(({ tint }) => sameTint(tint, surface))?.value}
      options={SURFACE_OPTIONS}
      onValueChange={(next) => {
        const chosen = SURFACE_PRESETS.find(({ value }) => value === next)
        if (chosen) setSurface(chosen.tint)
      }}
    />
  )
}

function Field({
  label,
  children,
}: {
  label: string
  children: React.ReactNode
}) {
  return (
    <div className="flex flex-col gap-2 py-2">
      <span className="text-[13px] text-muted-foreground">{label}</span>
      {children}
    </div>
  )
}

// One panel for the whole look: the devices to show it on, the colours, and
// the settings menu's own rows. Everything but the devices is the site's
// setting, so the whole page follows, and the choice is kept in this browser.
export function LookPanel({
  handle,
  onClose,
}: {
  /** The header's drag handle, given by the window that moves the panel. */
  handle: React.ReactNode
  onClose: () => void
}) {
  // The settings live in localStorage: draw the defaults until hydrated.
  const isHydrated = useHydrated()

  return (
    <div className="flex flex-col rounded-[22px] bg-surface-3 p-3 py-2 shadow-surface-5">
      <div className="flex items-start gap-2 pt-1 pb-1">
        {handle}
        <div className="flex min-w-0 flex-1 flex-col gap-0.5 pt-1">
          <span className="text-[14px] font-medium">Your look</span>
          <span className="text-[13px] text-muted-foreground">
            Every setting applies to the whole site.
          </span>
        </div>
        <Tooltip>
          <TooltipTrigger
            render={
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label="Close the look settings"
                onClick={onClose}
              />
            }
          >
            <XIcon />
          </TooltipTrigger>
          <TooltipContent>Close</TooltipContent>
        </Tooltip>
      </div>
      <Field label="Primary">
        {isHydrated ? <PrimaryPicker /> : <SwatchPlaceholder count={11} />}
      </Field>
      <Field label="Surface">
        {isHydrated ? <SurfacePicker /> : <SwatchPlaceholder count={8} />}
      </Field>
      <SiteSettingsFields hideColors />
      <Link
        href="/create"
        className="group/link mt-1 flex items-center justify-between gap-1.5 rounded-lg px-2 py-2.5 text-[13px] font-medium outline-none hover:bg-hover focus-visible:ring-2 focus-visible:ring-focus-ring"
      >
        Start a project with this look
        <ArrowRightIcon
          aria-hidden="true"
          className="size-4 transition-transform duration-feedback ease-feedback group-hover/link:translate-x-0.5"
        />
      </Link>
    </div>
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
