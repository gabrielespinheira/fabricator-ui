"use client"

import * as React from "react"
import { BellIcon, HouseIcon, SettingsIcon } from "@fabricator-ui/icons/themed"
import { cn } from "cn"

import {
  DENSITY_OPTIONS,
  ICON_LIBRARIES,
  ICON_STYLE_OPTIONS,
  RADIUS_OPTIONS,
  type SiteRadius,
  useSiteSetting,
} from "@/lib/site-settings"
import type { DensityName } from "@/registry/fabricator/density"
import type { IconStyle } from "@/registry/fabricator/icon-style"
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

// The other packs' icons, fetched when the panel first opens. Their tiles hold
// the space until then.
const PackIcons = React.lazy(() => import("./pack-icons"))

function IconRow({ children }: { children: React.ReactNode }) {
  return (
    <span className="flex items-center gap-2 [&_svg]:size-4">{children}</span>
  )
}

/** Fabricator's icons in one style, at the stroke they have at this size. */
function FabricatorIcons({ variant }: { variant: IconStyle }) {
  return (
    <IconRow>
      <HouseIcon size={16} variant={variant} />
      <BellIcon size={16} variant={variant} />
      <SettingsIcon size={16} variant={variant} />
    </IconRow>
  )
}

/** The pack in the style it comes back in, also while another one is chosen. */
function FabricatorPack() {
  const [iconStyle] = useSiteSetting("iconStyle")
  return <FabricatorIcons variant={iconStyle} />
}

const ICON_LIBRARY_CHOICES = ICON_LIBRARIES.map(({ value, label }) => ({
  value,
  label,
  preview:
    value === "fabricator" ? (
      <FabricatorPack />
    ) : (
      <IconRow>
        <React.Suspense>
          <PackIcons library={value} />
        </React.Suspense>
      </IconRow>
    ),
}))

const ICON_STYLE_CHOICES = ICON_STYLE_OPTIONS.map(({ value, label }) => ({
  value,
  label,
  preview: <FabricatorIcons variant={value} />,
}))

/**
 * The icon pack, each drawn with its own icons. Fabricator's comes in three
 * styles, so its row opens under the packs while it is chosen.
 */
export function IconsField() {
  const [iconLibrary, setIconLibrary] = useSiteSetting("iconLibrary")
  const [iconStyle, setIconStyle] = useSiteSetting("iconStyle")
  const hasStyles = iconLibrary === "fabricator"

  return (
    <div className="@container">
      <LookField label="Icons">
        <LookChoices
          label="Icons"
          className="grid-cols-3 @md:grid-cols-6"
          value={iconLibrary}
          onValueChange={setIconLibrary}
          options={ICON_LIBRARY_CHOICES}
        />
      </LookField>
      <div
        inert={!hasStyles}
        className={cn(
          "grid transition-[grid-template-rows,opacity] duration-move ease-move",
          hasStyles ? "grid-rows-[1fr]" : "grid-rows-[0fr] opacity-0"
        )}
      >
        {/* The bleed keeps the tiles' focus rings inside the clip. */}
        <div className="-mx-1 min-h-0 overflow-hidden px-1">
          <div className="pt-4 pb-px">
            <LookField label="Icon style">
              <LookChoices
                label="Icon style"
                className="grid-cols-3"
                value={iconStyle}
                onValueChange={setIconStyle}
                options={ICON_STYLE_CHOICES}
              />
            </LookField>
          </div>
        </div>
      </div>
    </div>
  )
}
