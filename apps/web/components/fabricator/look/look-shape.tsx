"use client"

import * as React from "react"
import { HouseIcon as ThemedHouseIcon } from "@fabricator-ui/icons/themed"
import { cn } from "cn"

import {
  BellIcon,
  CalendarIcon,
  HouseIcon,
  SearchIcon,
  StarIcon,
} from "@/lib/site-icons"
import {
  DENSITY_OPTIONS,
  ICON_LIBRARIES,
  ICON_STYLE_OPTIONS,
  RADIUS_OPTIONS,
  type SiteRadius,
  useSiteSetting,
} from "@/lib/site-settings"
import type { DensityName } from "@/registry/fabricator/density"
import {
  getRoleRadius,
  SQUIRCLE_CORNER_SCALE,
  SQUIRCLE_CORNER_SHAPE,
} from "@/registry/fabricator/radius"

import { LookChoices, LookField } from "./look-choices"

const PREVIEW_CONTROL_HEIGHT = 36

// A card's corner at half its size, where the sizes differ most. It's drawn at
// its own radius: the page's radius variables follow the current size.
function RadiusPreview({ size }: { size: SiteRadius }) {
  const radius = getRoleRadius(size, "card", PREVIEW_CONTROL_HEIGHT) / 2

  return (
    <span
      className="block h-6 w-10 border-s-[1.5px] border-t-[1.5px] border-current bg-current/10"
      style={{
        borderStartStartRadius: radius * SQUIRCLE_CORNER_SCALE,
        cornerShape: SQUIRCLE_CORNER_SHAPE,
      }}
    />
  )
}

// Three rows, as far apart as the density sets them.
const DENSITY_GAPS: Record<DensityName, string> = {
  compact: "gap-[3px]",
  default: "gap-[5px]",
  spacious: "gap-[7px]",
}

function DensityPreview({ density }: { density: DensityName }) {
  return (
    <span className={cn("flex w-10 flex-col", DENSITY_GAPS[density])}>
      {["w-full", "w-3/4", "w-5/6"].map((width) => (
        <span
          key={width}
          className={cn("block h-[3px] rounded-full bg-current/55", width)}
        />
      ))}
    </span>
  )
}

const RADIUS_CHOICES = RADIUS_OPTIONS.map(({ value, label }) => ({
  value,
  label,
  preview: <RadiusPreview size={value} />,
}))

const DENSITY_CHOICES = DENSITY_OPTIONS.map(({ value, label }) => ({
  value,
  label,
  preview: <DensityPreview density={value} />,
}))

/** How round every control and surface is. */
export function RadiusField() {
  const [radius, setRadius] = useSiteSetting("radius")

  return (
    <LookField label="Radius">
      <LookChoices
        label="Radius"
        className="grid-cols-2"
        value={radius}
        onValueChange={setRadius}
        options={RADIUS_CHOICES}
      />
    </LookField>
  )
}

/** How much room controls, rows and gaps take. */
export function DensityField() {
  const [density, setDensity] = useSiteSetting("density")

  return (
    <LookField label="Density">
      <LookChoices
        label="Density"
        className="grid-cols-3"
        value={density}
        onValueChange={setDensity}
        options={DENSITY_CHOICES}
      />
    </LookField>
  )
}

const ICON_STYLE_CHOICES = ICON_STYLE_OPTIONS.map(({ value, label }) => ({
  value,
  label,
  preview: <ThemedHouseIcon variant={value} />,
}))

/**
 * The icon library, with a few of the site's icons drawn from it. Fabricator's
 * comes in three styles, so choosing it offers those too.
 */
export function IconsField() {
  const [iconLibrary, setIconLibrary] = useSiteSetting("iconLibrary")
  const [iconStyle, setIconStyle] = useSiteSetting("iconStyle")

  return (
    <LookField label="Icons">
      <span
        aria-hidden="true"
        className="flex h-11 items-center justify-around rounded-[calc(var(--radius-control)-2px)] bg-foreground/[0.05] px-3 [&_svg]:size-[18px]"
      >
        <HouseIcon />
        <SearchIcon />
        <BellIcon />
        <CalendarIcon />
        <StarIcon />
      </span>
      <LookChoices
        label="Icons"
        layout="inline"
        className="grid-cols-3"
        value={iconLibrary}
        onValueChange={setIconLibrary}
        options={ICON_LIBRARIES}
      />
      {iconLibrary === "fabricator" && (
        <LookChoices
          label="Icon style"
          layout="inline"
          className="grid-cols-3"
          value={iconStyle}
          onValueChange={setIconStyle}
          options={ICON_STYLE_CHOICES}
        />
      )}
    </LookField>
  )
}
