"use client"

import * as React from "react"
import Link from "next/link"
import {
  ArrowRightIcon,
  GaugeIcon,
  MoonIcon,
  Rows3Icon,
  ShapesIcon,
  ShuffleIcon,
  SquareRoundCornerIcon,
  SunIcon,
  SunMoonIcon,
  TypeIcon,
  Volume2Icon,
  VolumeXIcon,
} from "@fabricator-ui/icons"
import { cn } from "cn"
import { useTheme } from "next-themes"

import { shuffleLook } from "@/lib/shuffle-look"
import {
  getSiteSettings,
  setSiteSettings,
  useSiteSetting,
} from "@/lib/site-settings"
import {
  PrimaryField,
  SurfaceField,
  ThemeField,
} from "@/components/fabricator/look/look-colour"
import {
  LoaderField,
  SoundField,
  SpeedField,
  SpinnerField,
} from "@/components/fabricator/look/look-motion"
import {
  DensityField,
  IconsField,
  RadiusField,
} from "@/components/fabricator/look/look-shape"
import { FontField } from "@/components/fabricator/look/look-type"
import { primarySwatch } from "@/components/fabricator/look/swatch-colors"
import { useHydrated } from "@/components/fabricator/site-settings"
import { tintToHex } from "@/registry/fabricator/surface-tint"
import { Button } from "@/styles/base-fabricator/ui/button"
import {
  ToggleGroup,
  ToggleGroupItem,
} from "@/styles/base-fabricator/ui/toggle-group"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/styles/base-fabricator/ui/tooltip"

// The colour and surface buttons show the current choice.
function PrimaryIcon() {
  const [colors] = useSiteSetting("colors")
  const swatch = primarySwatch(colors.primary)
  return (
    <span
      className={cn(
        "size-4 rounded-full bg-(--swatch) ring-1 ring-foreground/30 ring-inset",
        swatch.className
      )}
      style={swatch.style}
    />
  )
}

function SurfaceIcon() {
  const [surface] = useSiteSetting("surface")
  return (
    <span
      className="size-4 rounded-[5px] ring-1 ring-foreground/25 ring-inset"
      style={{ backgroundColor: tintToHex(surface) }}
    />
  )
}

function ThemeIcon() {
  const { resolvedTheme } = useTheme()
  return resolvedTheme === "light" ? <SunIcon /> : <MoonIcon />
}

function SoundIcon() {
  const [sound] = useSiteSetting("sound")
  return sound ? <Volume2Icon /> : <VolumeXIcon />
}

function MotionFields({ isPackage = false }: { isPackage?: boolean }) {
  return (
    <>
      <SpeedField />
      {isPackage ? null : <SpinnerField />}
      <LoaderField />
    </>
  )
}

// Each button opens its setting under the row. `Icon` draws the current
// value where it has one, so it reads only after hydration; `Placeholder`
// stands in until then.
const SETTINGS = [
  {
    value: "colour",
    label: "Colour",
    Icon: PrimaryIcon,
    Placeholder: () => <span className="size-4 rounded-full bg-active" />,
    Fields: PrimaryField,
  },
  {
    value: "surface",
    label: "Surface",
    Icon: SurfaceIcon,
    Placeholder: () => <span className="size-4 rounded-[5px] bg-active" />,
    Fields: SurfaceField,
  },
  {
    value: "theme",
    label: "Theme",
    Icon: ThemeIcon,
    Placeholder: SunMoonIcon,
    Fields: ThemeField,
  },
  {
    value: "radius",
    label: "Radius",
    Icon: SquareRoundCornerIcon,
    Placeholder: SquareRoundCornerIcon,
    Fields: RadiusField,
  },
  {
    value: "density",
    label: "Density",
    Icon: Rows3Icon,
    Placeholder: Rows3Icon,
    Fields: DensityField,
  },
  {
    value: "icons",
    label: "Icons",
    Icon: ShapesIcon,
    Placeholder: ShapesIcon,
    Fields: IconsField,
  },
  {
    value: "font",
    label: "Font",
    Icon: TypeIcon,
    Placeholder: TypeIcon,
    Fields: FontField,
  },
  {
    value: "motion",
    label: "Motion",
    Icon: GaugeIcon,
    Placeholder: GaugeIcon,
    Fields: MotionFields,
  },
  {
    value: "sound",
    label: "Sound",
    Icon: SoundIcon,
    Placeholder: Volume2Icon,
    Fields: SoundField,
  },
] as const

type Setting = (typeof SETTINGS)[number]

/**
 * Closes the panel on Escape or a pointer outside the bar, and gives focus
 * back to the open setting's button after Escape.
 */
function useDismiss(
  barRef: React.RefObject<HTMLDivElement | null>,
  isOpen: boolean,
  close: (shouldFocus: boolean) => void
) {
  React.useEffect(() => {
    const bar = barRef.current
    if (!isOpen || !bar) return

    function handlePointerDown(event: PointerEvent) {
      if (!(event.target instanceof Element)) return
      if (bar?.contains(event.target)) return
      close(false)
    }
    // On the bar itself, so Escape elsewhere on the page leaves it open.
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key !== "Escape") return
      event.preventDefault()
      close(true)
    }

    document.addEventListener("pointerdown", handlePointerDown)
    bar.addEventListener("keydown", handleKeyDown)
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown)
      bar.removeEventListener("keydown", handleKeyDown)
    }
  }, [barRef, isOpen, close])
}

/**
 * The site's look in one bar: a button per setting, and the chosen setting's
 * options opening under the row, over whatever sits below. Shuffle changes them
 * all but density. Every setting is the site's, so the whole site follows.
 * Internal to the website and docs; not a registry item.
 */
export function LookBar({
  isPackage = false,
  hasLink = true,
  className,
}: {
  /** Leaves out the icons and spinner, which a package install doesn't set. */
  isPackage?: boolean
  /** Ends the row with a link to Get started. */
  hasLink?: boolean
  className?: string
}) {
  // The settings live in localStorage: draw placeholders until hydrated.
  const isHydrated = useHydrated()
  const [openValue, setOpenValue] = React.useState<Setting["value"]>()
  // The last setting shown stays drawn while the panel closes.
  const [shownValue, setShownValue] = React.useState<Setting["value"]>()
  // Remounts the open panel, whose Custom swatch would otherwise stay chosen.
  const [shuffleCount, setShuffleCount] = React.useState(0)
  const { resolvedTheme, setTheme } = useTheme()
  const barRef = React.useRef<HTMLDivElement>(null)
  const panelId = React.useId()
  const isOpen = openValue !== undefined
  const settings = isPackage
    ? SETTINGS.filter(({ value }) => value !== "icons")
    : SETTINGS
  const shown = settings.find(({ value }) => value === shownValue)

  const close = React.useCallback(
    (shouldFocus: boolean) => {
      if (shouldFocus) {
        barRef.current
          ?.querySelector<HTMLElement>(`[data-setting="${openValue}"]`)
          ?.focus()
      }
      setOpenValue(undefined)
    },
    [openValue]
  )
  useDismiss(barRef, isOpen, close)

  function shuffle() {
    const mode = resolvedTheme === "light" ? "light" : "dark"
    const next = shuffleLook(getSiteSettings(), mode, { isPackage })
    setSiteSettings(next.settings)
    // The same theme again would replace System with it.
    if (next.mode !== mode) setTheme(next.mode)
    setShuffleCount((count) => count + 1)
  }

  return (
    // Holds the row's height; the bar grows over the content below when it
    // opens. Its own alignment, wherever it sits.
    <div
      className={cn(
        "relative z-20 h-11 w-full text-start",
        hasLink ? "max-w-[34rem]" : "max-w-[27rem]",
        className
      )}
    >
      <div
        ref={barRef}
        // Shuffle is as wide as a setting, so the icons sit evenly.
        style={{
          gridTemplateColumns: `minmax(0, ${settings.length}fr) minmax(0, 1fr) auto`,
        }}
        className="absolute inset-x-0 top-0 grid rounded-[calc(var(--radius-control)+var(--density-4))] bg-surface-3 p-1 shadow-surface-3"
      >
        <ToggleGroup
          aria-label="Your look"
          className="w-full"
          spacing={0.5}
          value={openValue ? [openValue] : []}
          onValueChange={(next) => {
            const chosen = SETTINGS.find(({ value }) => value === next[0])
            setOpenValue(chosen?.value)
            if (chosen) setShownValue(chosen.value)
          }}
        >
          {settings.map(({ value, label, Icon, Placeholder }) => (
            <Tooltip key={value}>
              {/* The item renders the trigger, so its data-slot stays the
                  group's and the selection finds the pressed item. */}
              <ToggleGroupItem
                value={value}
                aria-label={label}
                aria-controls={panelId}
                data-setting={value}
                className="flex-1 data-[size=default]:min-w-0 data-[size=default]:px-0"
                render={<TooltipTrigger />}
              >
                {isHydrated ? <Icon /> : <Placeholder />}
              </ToggleGroupItem>
              <TooltipContent>{label}</TooltipContent>
            </Tooltip>
          ))}
        </ToggleGroup>
        <div
          id={panelId}
          role="region"
          aria-label={shown?.label}
          inert={!isOpen}
          className={cn(
            "col-span-full row-start-2 grid transition-[grid-template-rows,opacity] duration-move ease-move",
            isOpen ? "grid-rows-[1fr]" : "grid-rows-[0fr] opacity-0"
          )}
        >
          <div className="min-h-0 overflow-hidden">
            <div className="flex flex-col gap-4 px-2 pt-3 pb-2">
              {shown?.value === "motion" ? (
                <MotionFields key={shuffleCount} isPackage={isPackage} />
              ) : shown ? (
                <shown.Fields key={shuffleCount} />
              ) : null}
            </div>
          </div>
        </div>
        <Tooltip>
          <TooltipTrigger
            render={
              <Button
                variant="ghost"
                size="icon"
                aria-label="Shuffle look"
                disabled={!isHydrated}
                onClick={shuffle}
                className="col-start-2 row-start-1 w-full min-w-0 self-center disabled:opacity-100"
              />
            }
          >
            <ShuffleIcon />
          </TooltipTrigger>
          <TooltipContent>Shuffle</TooltipContent>
        </Tooltip>
        {hasLink ? (
          <Button
            variant="ghost"
            // The items' size, so the row reads as one height.
            size="default"
            nativeButton={false}
            render={<Link href="/create" />}
            className="col-start-3 row-start-1 hidden self-center whitespace-nowrap sm:inline-flex"
          >
            Use this look
            <ArrowRightIcon aria-hidden="true" />
          </Button>
        ) : null}
      </div>
    </div>
  )
}
