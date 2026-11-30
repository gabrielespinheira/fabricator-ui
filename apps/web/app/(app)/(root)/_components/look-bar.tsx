"use client"

import * as React from "react"
import Link from "next/link"
import { ArrowRightIcon, MoonIcon, SunIcon } from "@fabricator-ui/icons"
import { useTheme } from "next-themes"

import {
  RADIUS_OPTIONS,
  useSiteSetting,
  type SiteRadius,
} from "@/lib/site-settings"
import { LookChoices } from "@/components/fabricator/look/look-choices"
import { PrimarySwatches } from "@/components/fabricator/look/look-colour"
import { useHydrated } from "@/components/fabricator/site-settings"
import {
  getRoleRadius,
  SQUIRCLE_CORNER_SCALE,
  SQUIRCLE_CORNER_SHAPE,
} from "@/registry/fabricator/radius"
import { Button } from "@/styles/base-fabricator/ui/button"

// A few hues around the wheel; the rainbow after them picks any other.
const PRIMARY_PRESETS = [
  "neutral",
  "blue",
  "violet",
  "pink",
  "orange",
  "green",
] as const

const CORNER_HEIGHT = 14

// A small control drawn at the shape's own corner: the page's radius
// variables follow the current shape, not this one.
function CornerPreview({ shape }: { shape: SiteRadius }) {
  const radius = getRoleRadius(shape, "control", CORNER_HEIGHT)
  const isSquircle = shape === "squircle"

  return (
    <span
      className="block h-3.5 w-5 border-[1.5px] border-current bg-current/10"
      style={{
        borderRadius: isSquircle ? radius * SQUIRCLE_CORNER_SCALE : radius,
        cornerShape: isSquircle ? SQUIRCLE_CORNER_SHAPE : undefined,
      }}
    />
  )
}

const CORNER_CHOICES = RADIUS_OPTIONS.map(({ value, label }) => ({
  value,
  label: `${label} corners`,
  preview: <CornerPreview shape={value} />,
}))

const THEME_CHOICES = [
  { value: "light", label: "Light", preview: <SunIcon /> },
  { value: "dark", label: "Dark", preview: <MoonIcon /> },
] as const

function CornerChoices() {
  const [radius, setRadius] = useSiteSetting("radius")

  return (
    <LookChoices
      label="Corners"
      layout="icon"
      className="grid-cols-[repeat(3,var(--density-32))]"
      value={radius}
      onValueChange={setRadius}
      options={CORNER_CHOICES}
    />
  )
}

function ThemeChoices() {
  const { resolvedTheme, setTheme } = useTheme()

  return (
    <LookChoices
      label="Theme"
      layout="icon"
      className="grid-cols-[repeat(2,var(--density-32))]"
      itemClassName="[&_svg]:size-4"
      value={resolvedTheme === "light" ? "light" : "dark"}
      onValueChange={setTheme}
      options={THEME_CHOICES}
    />
  )
}

function Placeholder({ count }: { count: number }) {
  return (
    <span aria-hidden="true" className="flex gap-0.5">
      {Array.from({ length: count }, (_, index) => (
        <span key={index} className="size-(--density-32) p-(--density-4)">
          <span className="block size-full rounded-(--radius-inner) bg-active" />
        </span>
      ))}
    </span>
  )
}

// The few settings that change the look most, in one bar over the preview:
// the primary colour, the corners and the theme. They are the site's, so the
// whole page and the preview follow; the rest are in the theme builder.
export function LookBar() {
  // The settings live in localStorage: draw placeholders until hydrated.
  const isHydrated = useHydrated()

  return (
    <div
      role="group"
      aria-label="Your look"
      className="flex max-w-full flex-wrap items-center justify-center gap-x-3 gap-y-1 rounded-(--radius-wrap) bg-surface-3 p-(--density-4) shadow-surface-3"
    >
      {isHydrated ? (
        <>
          <PrimarySwatches presets={PRIMARY_PRESETS} className="flex-nowrap" />
          <CornerChoices />
          <ThemeChoices />
        </>
      ) : (
        <>
          <Placeholder count={PRIMARY_PRESETS.length + 1} />
          <Placeholder count={RADIUS_OPTIONS.length} />
          <Placeholder count={THEME_CHOICES.length} />
        </>
      )}
      <Button
        variant="ghost"
        size="sm"
        nativeButton={false}
        render={<Link href="/create" />}
      >
        All settings
        <ArrowRightIcon aria-hidden="true" />
      </Button>
    </div>
  )
}
