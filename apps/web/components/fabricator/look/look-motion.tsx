"use client"

import * as React from "react"
import { Volume2Icon, VolumeXIcon } from "@fabricator-ui/icons"
import { cn } from "cn"

import { MOTION_SPEEDS, useSiteSetting } from "@/lib/site-settings"
import type { LoaderName } from "@/registry/fabricator/loader"
import { SPINNERS } from "@/registry/fabricator/shared/lib/spinner-model"
import { Skeleton } from "@/styles/base-fabricator/ui/skeleton"
import { Spinner } from "@/styles/base-fabricator/ui/spinner"

import { LookChoices, LookField } from "./look-choices"

// A row of content as each loader draws it: an avatar and two lines.
function LoaderPreview({ loader }: { loader: LoaderName }) {
  return (
    <span
      className={cn(
        "flex w-16 items-center gap-1.5",
        loader === "blueprint" ? "loader-blueprint" : "loader-skeleton"
      )}
    >
      <Skeleton className="size-5 shrink-0 rounded-full" />
      <span className="flex flex-1 flex-col gap-1">
        <Skeleton className="h-1.5 w-full rounded-full" />
        <Skeleton className="h-1.5 w-2/3 rounded-full" />
      </span>
    </span>
  )
}

const LOADER_CHOICES = [
  {
    value: "skeleton",
    label: "Skeleton",
    preview: <LoaderPreview loader="skeleton" />,
  },
  {
    value: "blueprint",
    label: "Blueprint",
    preview: <LoaderPreview loader="blueprint" />,
  },
] as const

const SPINNER_CHOICES = SPINNERS.map(({ value, label }) => ({
  value,
  label,
  preview: <Spinner variant={value} aria-hidden="true" className="size-4" />,
}))

const SOUND_CHOICES = [
  { value: "off", label: "Off", preview: <VolumeXIcon /> },
  { value: "on", label: "On", preview: <Volume2Icon /> },
] as const

/** How fast everything moves, or not at all. */
export function SpeedField() {
  const [motion, setMotion] = useSiteSetting("motion")

  return (
    <LookField label="Speed">
      <LookChoices
        label="Motion speed"
        layout="inline"
        className="grid-cols-5"
        value={motion}
        onValueChange={setMotion}
        options={MOTION_SPEEDS}
      />
    </LookField>
  )
}

/** The spinner every loading state draws. */
export function SpinnerField() {
  const [spinner, setSpinner] = useSiteSetting("spinner")

  return (
    <LookField
      label="Spinner"
      value={SPINNERS.find(({ value }) => value === spinner)?.label}
    >
      <LookChoices
        label="Spinner"
        layout="icon"
        // As many 30px columns as fit: 8 in the panel, 11 on a page.
        className="grid-cols-[repeat(auto-fill,minmax(1.875rem,1fr))]"
        // Faint dots vanish in grey: draw every spinner in the text colour.
        itemClassName="text-foreground/80"
        value={spinner}
        onValueChange={setSpinner}
        options={SPINNER_CHOICES}
      />
    </LookField>
  )
}

/** How content draws while it loads. */
export function LoaderField() {
  const [loader, setLoader] = useSiteSetting("loader")

  return (
    <LookField label="Loader">
      <LookChoices
        label="Loader"
        className="grid-cols-2"
        value={loader}
        onValueChange={setLoader}
        options={LOADER_CHOICES}
      />
    </LookField>
  )
}

/** The interface's sounds, on or off. */
export function SoundField() {
  const [sound, setSound] = useSiteSetting("sound")

  return (
    <LookField label="Sound">
      <LookChoices
        label="Sound"
        layout="inline"
        className="grid-cols-2"
        value={sound ? "on" : "off"}
        onValueChange={(next) => setSound(next === "on")}
        options={SOUND_CHOICES}
      />
    </LookField>
  )
}

/** Motion speed, spinner, loader and sound. */
export function LookMotionFields({
  isSourceOnlyHidden = false,
}: {
  /** Leaves out the spinner and sound, which a package install doesn't set. */
  isSourceOnlyHidden?: boolean
}) {
  return (
    <>
      <SpeedField />
      {isSourceOnlyHidden ? null : <SpinnerField />}
      <LoaderField />
      {isSourceOnlyHidden ? null : <SoundField />}
    </>
  )
}
