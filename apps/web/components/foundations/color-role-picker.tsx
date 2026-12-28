"use client"

import * as React from "react"
import {
  CircleAlertIcon,
  CircleCheckIcon,
  InfoIcon,
  MonitorIcon,
  MoonIcon,
  SunIcon,
  TriangleAlertIcon,
} from "@fabricator-ui/icons"
import { cn } from "cn"
import { useTheme } from "next-themes"

import {
  ROLE_PRESETS,
  SURFACE_PRESETS,
  useSiteSetting,
} from "@/lib/site-settings"
import {
  RoleSwatch,
  Segmented,
  TintSwatch,
  useHydrated,
} from "@/components/fabricator/site-settings"
import { DemoFrame } from "@/components/foundations/demo-frame"
import {
  cssBlock,
  CssFigure,
  GradientSlider,
  hueTrack,
  pageTrack,
  roleLightnessTrack,
  roleStrengthTrack,
  SliderRow,
  surfaceStrengthTrack,
} from "@/components/foundations/picker-parts"
import { THEME_VARS } from "@/components/foundations/theme-vars"
import {
  COLOR_ROLES,
  type ColorRole,
  normalizeRoleColor,
  ROLE_HUE_RANGES,
  ROLE_LIGHTNESS_RANGE,
  type RoleColor,
  roleLightness,
  roleLiterals,
  roleMaxChroma,
  roleStrength,
  roleVariables,
  sameRoleColor,
} from "@/registry/fabricator/color-roles"
import { contrast, layer } from "@/registry/fabricator/contrast"
import { PALETTE_LINKS } from "@/registry/fabricator/foundations"
import {
  mutedForegroundLiteral,
  normalizeTint,
  sameTint,
  SURFACE_LIGHTNESS_RANGE,
  surfaceLadder,
  surfaceLightness,
  surfaceMaxChroma,
  type SurfaceTint,
} from "@/registry/fabricator/surface-tint"
import {
  Alert,
  AlertDescription,
  AlertTitle,
} from "@/styles/base-fabricator/ui/alert"
import { Badge } from "@/styles/base-fabricator/ui/badge"
import { Button } from "@/styles/base-fabricator/ui/button"
import { Checkbox } from "@/styles/base-fabricator/ui/checkbox"
import { Progress } from "@/styles/base-fabricator/ui/progress"
import { Switch } from "@/styles/base-fabricator/ui/switch"
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/styles/base-fabricator/ui/tabs"
import {
  ToggleGroup,
  ToggleGroupItem,
} from "@/styles/base-fabricator/ui/toggle-group"

const ROLE_LABELS: Record<ColorRole, string> = {
  primary: "Primary",
  secondary: "Secondary",
  info: "Info",
  success: "Success",
  warning: "Warning",
  destructive: "Destructive",
}

type Mode = "light" | "dark"
type PreviewTheme = Mode | "system"

// The site's theme switcher, for the preview.
const PREVIEW_THEMES: {
  value: PreviewTheme
  label: string
  icon: React.ReactNode
}[] = [
  { value: "light", label: "Light preview", icon: <SunIcon /> },
  { value: "system", label: "Preview follows the site", icon: <MonitorIcon /> },
  { value: "dark", label: "Dark preview", icon: <MoonIcon /> },
]

// --- A small app in one theme -----------------------------------------------

const DEPLOYMENTS = [
  {
    name: "api",
    status: "success",
    label: "Ready",
    Icon: CircleCheckIcon,
    detail: "2m ago",
  },
  {
    name: "web",
    status: "warning",
    label: "Building",
    Icon: TriangleAlertIcon,
    progress: 64,
  },
  {
    name: "worker",
    status: "destructive",
    label: "Failed",
    Icon: CircleAlertIcon,
    action: "Remove",
  },
] as const

/**
 * A deployments screen built from the real components. It is the same for
 * every role, so the whole of it stays in view while any role changes:
 * secondary and primary buttons, an info alert, success, warning and
 * destructive badges, a destructive button, checked controls, a link and a
 * success toast.
 */
function AppScene() {
  return (
    <div className="flex">
      <nav className="hidden w-36 shrink-0 flex-col gap-0.5 bg-surface-2 p-2 text-[13px] shadow-surface-2 sm:flex">
        <span className="px-2 py-1.5 font-semibold">Acme</span>
        <span className="rounded-md px-2 py-1.5 text-muted-foreground">
          Overview
        </span>
        <span className="rounded-md bg-active px-2 py-1.5 font-medium">
          Deployments
        </span>
        <span className="rounded-md px-2 py-1.5 text-muted-foreground">
          Domains
        </span>
        <span className="rounded-md px-2 py-1.5 text-muted-foreground">
          Settings
        </span>
      </nav>
      <div className="flex min-w-0 flex-1 flex-col gap-3 p-3">
        <div className="flex items-center justify-between gap-2">
          <span className="truncate text-[14px] font-semibold">
            Deployments
          </span>
          <div className="flex shrink-0 gap-1.5">
            <Button size="sm" variant="secondary">
              Cancel
            </Button>
            <Button size="sm">Deploy</Button>
          </div>
        </div>
        <Alert variant="info" contrast="high" className="p-3">
          <InfoIcon />
          <AlertTitle>Preview ready</AlertTitle>
          <AlertDescription>Review it before it goes live.</AlertDescription>
        </Alert>
        <div className="flex flex-col rounded-lg bg-surface-3 text-[13px] shadow-surface-3">
          {DEPLOYMENTS.map((deployment) => (
            <div
              key={deployment.name}
              className="flex h-10 items-center gap-3 border-b border-border/60 px-3 last:border-b-0"
            >
              <span className="w-12 shrink-0 font-medium">
                {deployment.name}
              </span>
              <Badge variant={deployment.status}>
                <deployment.Icon data-icon="inline-start" />
                {deployment.label}
              </Badge>
              <span className="ms-auto flex text-[12px] text-muted-foreground">
                {"progress" in deployment ? (
                  <Progress
                    value={deployment.progress}
                    aria-label={`${deployment.name} build`}
                    className="w-20"
                  />
                ) : "action" in deployment ? (
                  <Button size="xs" variant="destructive">
                    {deployment.action}
                  </Button>
                ) : (
                  deployment.detail
                )}
              </span>
            </div>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[12px]">
          <label className="flex items-center gap-2">
            <Checkbox defaultChecked />
            Notify me
          </label>
          <label className="flex items-center gap-2">
            <Switch size="sm" defaultChecked />
            Auto deploy
          </label>
          <Button size="sm" variant="link" className="ms-auto px-0">
            View logs
          </Button>
        </div>
        <div className="flex items-center gap-2 rounded-lg bg-surface-5 py-1.5 ps-3 pe-1.5 text-[12px] shadow-surface-5">
          <CircleCheckIcon className="size-4 shrink-0 text-success-mark" />
          <span className="min-w-0 flex-1 truncate">
            api is live on production
          </span>
          <Button size="xs" variant="ghost">
            Undo
          </Button>
        </div>
      </div>
    </div>
  )
}

/**
 * The preview's theme. Light and dark set the theme's tokens inline, plus the
 * `dark` class (or the light scene marker, which the site's `dark:` variant
 * skips) for the components' theme variants, so the scene renders in that
 * theme whatever the site's. System leaves it to the site.
 */
function Scene({
  theme,
  className,
  children,
}: {
  theme: PreviewTheme
  className?: string
  children: React.ReactNode
}) {
  const isForced = theme !== "system"
  return (
    <div
      data-theme-scene={isForced ? theme : undefined}
      style={isForced ? THEME_VARS[theme] : undefined}
      className={cn(
        "bg-surface-1 text-foreground shadow-surface-1",
        theme === "dark" && "dark",
        className
      )}
    >
      {children}
    </div>
  )
}

// --- The selected role's tokens, with their contrast on the page -------------

function paint(token: string, opacity: number) {
  return opacity === 1
    ? `var(--${token})`
    : `color-mix(in oklab, var(--${token}) ${opacity * 100}%, transparent)`
}

function Ratio({ value, minimum }: { value: number; minimum: number }) {
  return (
    <span
      className={cn(
        "tabular-nums",
        value >= minimum ? "text-muted-foreground" : "text-destructive-text"
      )}
    >
      {value.toFixed(1)}:1
    </span>
  )
}

type Chip = {
  label: string
  background: string
  color: string
  border?: string
  shadow?: string
  ratio: number
  /** The contrast it must keep. */
  minimum: number
  /** Drawn as a dot: a mark never carries words. */
  isMark?: boolean
}

/** Text and marks keep their contrast from the page up to here. */
const DIALOG_LEVEL = 5

const LEVELS = [1, 2, 3, 4, 5, 6, 7, 8]

function roleChips(
  role: ColorRole,
  color: RoleColor,
  mode: Mode,
  surface: SurfaceTint
): Chip[] {
  const tokens = roleLiterals(role, mode, color, surface)
  const levels = surfaceLadder(mode, surface)
  const [page] = levels
  const fill = tokens[role]
  const foreground = tokens[`${role}-foreground`]
  const text = tokens[`${role}-text`]
  const isSecondary = role === "secondary"
  // Secondary is already a tint: hover is 80% of it, press its full strength.
  // Text and marks count on the worst of the levels up to dialogs.
  const onSurfaces = (token: string) =>
    Math.min(
      ...levels
        .slice(0, DIALOG_LEVEL)
        .map((level) => contrast(tokens[token], level))
    )
  const states = isSecondary
    ? [
        { label: "Fill", token: role, opacity: 1 },
        { label: "Hover", token: role, opacity: 0.8 },
      ]
    : [
        { label: "Fill", token: role, opacity: 1 },
        { label: "Hover", token: `${role}-hover`, opacity: 1 },
        { label: "Press", token: `${role}-press`, opacity: 1 },
      ]
  return [
    ...states.map(({ label, token, opacity }) => ({
      label,
      background: paint(token, opacity),
      color: `var(--${role}-foreground)`,
      ratio: contrast(foreground, layer(tokens[token], page, opacity)),
      minimum: 4.5,
    })),
    ...(isSecondary
      ? []
      : [
          {
            label: "Soft",
            background: paint(role, 0.12),
            color: `var(--${role}-text)`,
            ratio: contrast(text, layer(fill, page, 0.12)),
            minimum: 4.5,
          },
        ]),
    {
      label: "Text",
      background: "transparent",
      color: `var(--${role}-text)`,
      border: `var(--${role}-border)`,
      ratio: onSurfaces(`${role}-text`),
      minimum: 7,
    },
    {
      label: "Mark",
      background: "transparent",
      color: `var(--${role}-mark)`,
      ratio: onSurfaces(`${role}-mark`),
      minimum: 3,
      isMark: true,
    },
    {
      label: "Surfaces",
      background: `var(--${role}-surface-1)`,
      color: `var(--${role}-text)`,
      shadow: "var(--shadow-1)",
      ratio: Math.min(
        ...LEVELS.map((level) =>
          contrast(text, tokens[`${role}-surface-${level}`])
        )
      ),
      minimum: 4.5,
    },
  ]
}

/**
 * The eight surface levels with muted text, the weakest text that sits on
 * them: AAA (7:1) up to dialogs (level 5), and AA above.
 */
function surfaceChips(mode: Mode, surface: SurfaceTint): Chip[] {
  const muted = mutedForegroundLiteral(mode, surface)
  return surfaceLadder(mode, surface).map((level, index) => ({
    label: String(index + 1),
    background: `var(--surface-${index + 1})`,
    color: "var(--muted-foreground)",
    shadow: `var(--shadow-${index + 1})`,
    ratio: contrast(muted, level),
    minimum: index < DIALOG_LEVEL ? 7 : 4.5,
  }))
}

/**
 * The selected tab's tokens in the preview's theme, each with its WCAG
 * contrast: a role's fill at rest, on hover and pressed, its soft wash, text,
 * mark and text on its tinted surfaces; or the surface levels with muted text.
 */
function TokenRow({
  title,
  chips,
  theme,
}: {
  title: string
  chips: Chip[]
  theme: PreviewTheme
}) {
  return (
    <div className="flex flex-col gap-2">
      <span className="text-[13px] font-medium text-foreground">{title}</span>
      <Scene theme={theme} className="rounded-lg p-2">
        <div
          className="grid gap-1.5"
          style={{
            gridTemplateColumns: `repeat(${chips.length}, minmax(0, 1fr))`,
          }}
        >
          {chips.map((chip) => (
            <div
              key={chip.label}
              className="flex min-w-0 flex-col items-center gap-1"
            >
              <span
                className="flex h-7 w-full items-center justify-center rounded-md border border-transparent text-[12px] font-medium"
                style={{
                  backgroundColor: chip.background,
                  color: chip.color,
                  borderColor: chip.border,
                  boxShadow: chip.shadow,
                }}
              >
                {chip.isMark ? (
                  <span className="size-2.5 rounded-full bg-current" />
                ) : (
                  "Aa"
                )}
              </span>
              <span className="truncate text-[11px] text-muted-foreground">
                {chip.label} <Ratio value={chip.ratio} minimum={chip.minimum} />
              </span>
            </div>
          ))}
        </div>
      </Scene>
    </div>
  )
}

// --- The picker ----------------------------------------------------------------

type Tab = "surface" | ColorRole

const TABS: Tab[] = ["surface", ...COLOR_ROLES]

const TAB_LABELS: Record<Tab, string> = { surface: "Surface", ...ROLE_LABELS }

type Preset = { value: string; label: string; swatch: React.ReactNode }

type LightnessControl = {
  label: string
  /** From 0 to 1, like the range. */
  value: number
  range: readonly [number, number]
  track: string
  onChange: (value: number) => void
}

const single = (value: number | readonly number[]) =>
  typeof value === "number" ? value : value[0]

/**
 * Presets, then hue, strength (0 to 1) and lightness, for whichever tab is
 * selected. The hue slider covers the tab's range: the wheel, or a status's
 * family. A role has one lightness; the surface has one for each theme's page.
 */
function ColourControls({
  label,
  presets,
  preset,
  onPresetChange,
  hue,
  hueRange: [hueFrom, hueTo],
  onHueChange,
  strength,
  strengthTrack,
  onStrengthChange,
  lightness,
}: {
  label: string
  presets: Preset[]
  preset: string | undefined
  onPresetChange: (value: string) => void
  hue: number
  hueRange: readonly [number, number]
  onHueChange: (hue: number) => void
  strength: number
  strengthTrack: string
  onStrengthChange: (strength: number) => void
  lightness: LightnessControl[]
}) {
  return (
    <div className="flex flex-col gap-3">
      <ToggleGroup
        aria-label={`${label} presets`}
        value={preset ? [preset] : []}
        onValueChange={(next) => {
          if (next[0]) onPresetChange(next[0])
        }}
        spacing={1}
        size="sm"
        className="flex-wrap"
      >
        {presets.map((option) => (
          <ToggleGroupItem
            key={option.value}
            value={option.value}
            className="gap-2 rounded-full! ps-2.5 pe-3 text-[13px] text-muted-foreground aria-pressed:text-foreground"
          >
            {option.swatch}
            {option.label}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
      <SliderRow label="Hue" value={`${Math.round(hue)}°`}>
        {(labelId) => (
          <GradientSlider
            aria-labelledby={labelId}
            value={[hue]}
            min={hueFrom}
            max={hueTo === 360 ? 359 : hueTo}
            step={1}
            onValueChange={(value) => onHueChange(single(value))}
            track={hueTrack(hueFrom, hueTo)}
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
            onValueChange={(value) => onStrengthChange(single(value) / 100)}
            track={strengthTrack}
          />
        )}
      </SliderRow>
      {lightness.map((control) => (
        <SliderRow
          key={control.label}
          label={control.label}
          value={`${Math.round(control.value * 1000) / 10}%`}
        >
          {(labelId) => (
            <GradientSlider
              aria-labelledby={labelId}
              value={[Math.round(control.value * 1000) / 10]}
              min={control.range[0] * 100}
              max={control.range[1] * 100}
              step={0.5}
              onValueChange={(value) => control.onChange(single(value) / 100)}
              track={control.track}
            />
          )}
        </SliderRow>
      ))}
    </div>
  )
}

function cssFor(surface: SurfaceTint, colors: Record<ColorRole, RoleColor>) {
  return [
    cssBlock(":root", {
      "surface-hue": String(surface.hue),
      "surface-chroma": String(surface.chroma),
      "surface-light": String(surfaceLightness("light", surface)),
      "surface-dark": String(surfaceLightness("dark", surface)),
      ...roleVariables(colors),
    }),
    "/* Let the theme tokens follow the surfaces and the roles. */",
    cssBlock(":root", PALETTE_LINKS.light),
    cssBlock(".dark", PALETTE_LINKS.dark),
  ].join("\n\n")
}

const SURFACE_OPTIONS: Preset[] = SURFACE_PRESETS.map(
  ({ value, label, tint }) => ({
    value,
    label,
    swatch: <TintSwatch tint={tint} />,
  })
)

/**
 * Sets the surface tint and the colour roles for the whole site: pick a tab,
 * then a preset or a hue (statuses keep to their family), a strength and a
 * lightness.
 * Every tab shares one preview, an app with its own theme switch, followed by
 * the tab's tokens with their contrast; then the CSS that applies it all in a
 * project.
 */
export function ColorRolePicker() {
  const [tab, setTab] = React.useState<Tab>("surface")
  const [colors, setColors] = useSiteSetting("colors")
  const [surface, setSurface] = useSiteSetting("surface")
  const [theme, setTheme] = React.useState<PreviewTheme>("system")
  // System follows the site; its theme is only known after hydration.
  const { resolvedTheme } = useTheme()
  const hydrated = useHydrated()
  const mode: Mode =
    theme === "system"
      ? hydrated && resolvedTheme === "dark"
        ? "dark"
        : "light"
      : theme

  const controls =
    tab === "surface"
      ? surfaceControls(surface, (next) => setSurface(normalizeTint(next)))
      : roleControls(tab, colors[tab], (next) =>
          setColors({ ...colors, [tab]: normalizeRoleColor(tab, next) })
        )
  const chips =
    tab === "surface"
      ? surfaceChips(mode, surface)
      : roleChips(tab, colors[tab], mode, surface)

  return (
    <>
      <DemoFrame
        className="flex-col flex-nowrap items-stretch gap-5 sm:p-6"
        caption="Pick the surface or a role, then a preset or your own colour: hue, strength and lightness set --<role>-hue, --<role>-chroma and --<role>-lightness (100% strength is the most the screen can show). The surface has a lightness for each theme's page. A role's fill is exactly the colour you pick, and its label turns white or black to stay readable. Primary and secondary take any hue; info stays blue, success green, warning orange to yellow and destructive red to orange. Every tab shares the preview, so you see the whole interface change; switch its theme above it. The numbers are WCAG contrast: 4.5:1 for labels, 7:1 for text and 3:1 for marks, on every surface up to dialogs. The choice applies to the whole site and is saved in this browser."
      >
        <Tabs
          value={tab}
          onValueChange={(next) => {
            const selected = TABS.find((option) => option === next)
            if (selected) setTab(selected)
          }}
          className="gap-4"
        >
          <TabsList
            aria-label="Colour to set"
            className="w-full max-w-full overflow-x-auto"
          >
            {TABS.map((option) => (
              <TabsTrigger key={option} value={option}>
                {TAB_LABELS[option]}
              </TabsTrigger>
            ))}
          </TabsList>
          {TABS.map((option) => (
            <TabsContent key={option} value={option}>
              {option === tab ? (
                <ColourControls label={TAB_LABELS[tab]} {...controls} />
              ) : null}
            </TabsContent>
          ))}
        </Tabs>

        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between gap-3">
            <span className="text-[13px] font-medium text-foreground">
              Preview
            </span>
            <Segmented
              label="Preview theme"
              value={theme}
              onValueChange={setTheme}
              options={PREVIEW_THEMES}
            />
          </div>
          <Scene theme={theme} className="overflow-hidden rounded-xl">
            <AppScene />
          </Scene>
        </div>

        <TokenRow
          title={
            tab === "surface"
              ? "Surface levels, with muted text"
              : `${TAB_LABELS[tab]} tokens`
          }
          chips={chips}
          theme={theme}
        />
      </DemoFrame>

      <CssFigure caption="globals.css" css={cssFor(surface, colors)} />
    </>
  )
}

/** The surface tab: its presets, any hue, a strength and each page's lightness. */
function surfaceControls(
  surface: SurfaceTint,
  setSurface: (next: SurfaceTint) => void
) {
  const strength = surface.chroma / surfaceMaxChroma(surface.hue)
  return {
    presets: SURFACE_OPTIONS,
    preset: SURFACE_PRESETS.find(({ tint }) => sameTint(tint, surface))?.value,
    onPresetChange: (value: string) => {
      const selected = SURFACE_PRESETS.find((option) => option.value === value)
      if (selected) setSurface(selected.tint)
    },
    hue: surface.hue,
    hueRange: [0, 360] as const,
    onHueChange: (hue: number) =>
      setSurface({ ...surface, hue, chroma: strength * surfaceMaxChroma(hue) }),
    strength,
    strengthTrack: surfaceStrengthTrack(surface.hue),
    onStrengthChange: (share: number) =>
      setSurface({
        ...surface,
        chroma: share * surfaceMaxChroma(surface.hue),
      }),
    lightness: (["light", "dark"] as const).map((mode) => ({
      label: mode === "light" ? "Light page" : "Dark page",
      value: surfaceLightness(mode, surface),
      range: SURFACE_LIGHTNESS_RANGE[mode],
      track: pageTrack(mode, surface),
      onChange: (value: number) => setSurface({ ...surface, [mode]: value }),
    })),
  }
}

/**
 * A role's tab: its presets, its hue range, strength as a share of the most
 * chroma its hue and lightness hold (kept when either moves), and lightness.
 */
function roleControls(
  role: ColorRole,
  color: RoleColor,
  setColor: (next: RoleColor) => void
) {
  const strength = roleStrength(color)
  const lightness = roleLightness(color)
  const at = (hue: number, l: number, share = strength) =>
    setColor({ hue, chroma: share * roleMaxChroma(hue, l), lightness: l })
  return {
    presets: ROLE_PRESETS[role].map(({ value, label, color: swatch }) => ({
      value,
      label,
      swatch: <RoleSwatch color={swatch} />,
    })),
    preset: ROLE_PRESETS[role].find((option) =>
      sameRoleColor(option.color, color)
    )?.value,
    onPresetChange: (value: string) => {
      const selected = ROLE_PRESETS[role].find(
        (option) => option.value === value
      )
      if (selected) setColor(selected.color)
    },
    hue: color.hue,
    hueRange: ROLE_HUE_RANGES[role],
    onHueChange: (hue: number) => at(hue, lightness),
    strength,
    strengthTrack: roleStrengthTrack(color),
    onStrengthChange: (share: number) => at(color.hue, lightness, share),
    lightness: [
      {
        label: "Lightness",
        value: lightness,
        range: ROLE_LIGHTNESS_RANGE,
        track: roleLightnessTrack(color),
        onChange: (value: number) => at(color.hue, value),
      },
    ],
  }
}
