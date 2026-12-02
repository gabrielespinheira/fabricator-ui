"use client"

import * as React from "react"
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
  RADIUS_OPTIONS,
  useSiteSetting,
  type SiteRadius,
} from "@/lib/site-settings"
import type { DensityName } from "@/registry/fabricator/density"
import {
  getRoleRadius,
  SQUIRCLE_CORNER_SCALE,
  SQUIRCLE_CORNER_SHAPE,
} from "@/registry/fabricator/radius"

import { LookChoices, LookField } from "./look-choices"

const PREVIEW_CONTROL_HEIGHT = 28

// The shape's control corner on a small button, drawn at its own radius:
// the page's radius variables follow the current shape, not this one.
function RadiusPreview({ shape }: { shape: SiteRadius }) {
  const radius = getRoleRadius(shape, "control", PREVIEW_CONTROL_HEIGHT)
  const isSquircle = shape === "squircle"

  return (
    <span
      className="block h-7 w-14 border-[1.5px] border-current bg-current/10"
      style={{
        borderRadius: isSquircle ? radius * SQUIRCLE_CORNER_SCALE : radius,
        cornerShape: isSquircle ? SQUIRCLE_CORNER_SHAPE : undefined,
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
  preview: <RadiusPreview shape={value} />,
}))

const DENSITY_CHOICES = DENSITY_OPTIONS.map(({ value, label }) => ({
  value,
  label,
  preview: <DensityPreview density={value} />,
}))

/** The corner shape of every control and surface. */
export function RadiusField() {
  const [radius, setRadius] = useSiteSetting("radius")

  return (
    <LookField label="Radius">
      <LookChoices
        label="Radius"
        className="grid-cols-3"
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

/** The icon library, with a few of the site's icons drawn from it. */
export function IconsField() {
  const [iconLibrary, setIconLibrary] = useSiteSetting("iconLibrary")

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
    </LookField>
  )
}

/** Radius, density and the icon library. */
export function LookShapeFields({
  isIconsHidden = false,
}: {
  /** Leaves out the icon library, which a package install doesn't set. */
  isIconsHidden?: boolean
}) {
  return (
    <>
      <RadiusField />
      <DensityField />
      {isIconsHidden ? null : <IconsField />}
    </>
  )
}
