// The brand color and the density, tried on an invitation before anyone
// sees them. The preview carries both itself: the color as the invitation's
// own fill and the density through its own DensityProvider, so the app's
// theme and look stay as they are.
import * as React from "react"
import { CircleCheckIcon } from "@fabricator-ui/icons-react-native"
import { View } from "react-native"
import { useCSSVariable, useUniwind } from "uniwind"

import { getBrandReport } from "@/registry/bases/__base__/blocks/settings-01/lib/settings-color-model"
import { BRAND_SWATCHES } from "@/registry/bases/__base__/blocks/settings-01/lib/settings-data"
import { type SettingsDensity } from "@/registry/bases/__base__/blocks/settings-01/lib/settings-model"
import { SettingsChoice } from "@/registry/native/blocks/settings-01/components/settings-controls"
import { SettingsLogo } from "@/registry/native/blocks/settings-01/components/settings-logo"
import {
  SettingsRow,
  SettingsSection,
  SettingsTitle,
} from "@/registry/native/blocks/settings-01/components/settings-section"
import type {
  SaveSetting,
  SaveStatus,
} from "@/registry/native/blocks/settings-01/hooks/use-workspace-settings"
import {
  reaches,
  useContentWidth,
} from "@/registry/native/hooks/use-content-width"
import { parseNumber } from "@/registry/native/lib/motion-tokens"
import { Button } from "@/registry/native/ui/button"
import { ColorPickerPopover } from "@/registry/native/ui/color-picker"
import { DensityProvider } from "@/registry/native/ui/density"
import { Field, FieldDescription } from "@/registry/native/ui/field"
import { Text, TextStyle } from "@/registry/native/ui/text"

const DENSITIES: { value: SettingsDensity; label: string }[] = [
  { value: "compact", label: "Compact" },
  { value: "default", label: "Default" },
  { value: "spacious", label: "Spacious" },
]

const COLOR_SAVE_DELAY = 600

/** The brand color and the density, on the page a new member sees first. */
export function SettingsLookCard({
  name,
  logo,
  brandColor,
  density,
  statuses,
  onSave,
  onColorPreview,
}: {
  name: string
  logo: string | null
  brandColor: string
  density: SettingsDensity
  statuses: { brandColor?: SaveStatus; density?: SaveStatus }
  onSave: SaveSetting
  /** The color being picked, until it is saved. */
  onColorPreview: (color: string | null) => void
}) {
  const [color, setColor] = React.useState(brandColor)
  const [isPicking, setPicking] = React.useState(false)
  const shown = isPicking ? color : brandColor
  const { width, onLayout } = useContentWidth()
  const isSideBySide = reaches(width, "md")
  const gap = parseNumber(useCSSVariable("--density-24"), 24)
  // The web's `1fr 1.25fr` columns, measured out: with flex ratios the
  // preview keeps its card's width and squeezes the controls.
  const controlsWidth = ((width - gap) * 4) / 9

  // Dragging through the picker saves once, when it rests.
  React.useEffect(() => {
    if (!isPicking) return
    const timer = setTimeout(() => {
      setPicking(false)
      onColorPreview(null)
      void onSave("brandColor", color, { undo: "Brand color changed" })
    }, COLOR_SAVE_DELAY)
    return () => clearTimeout(timer)
  }, [color, isPicking, onColorPreview, onSave])

  // Leaving the section before the color rests saves it now, so the sidebar
  // doesn't keep a preview nobody can finish.
  const pending = React.useRef<string | null>(null)
  pending.current = isPicking ? color : null
  React.useEffect(
    () => () => {
      if (pending.current === null) return
      onColorPreview(null)
      void onSave("brandColor", pending.current, {
        undo: "Brand color changed",
      })
    },
    [onColorPreview, onSave]
  )

  return (
    <SettingsSection
      title="Look"
      description="Sign-in, invitations and the portal your customers see."
    >
      <View
        onLayout={onLayout}
        style={isSideBySide ? { columnGap: gap } : undefined}
        className={
          isSideBySide ? "flex-row" : "flex-col gap-(--density-gap-24)"
        }
      >
        <View
          style={isSideBySide ? { width: controlsWidth } : undefined}
          className={
            isSideBySide
              ? "gap-(--density-gap-20)"
              : "min-w-0 flex-1 gap-(--density-gap-20)"
          }
        >
          <SettingsRow
            title="Brand color"
            description="On buttons and links."
            status={isPicking ? undefined : statuses.brandColor}
            isInline
          >
            <ColorPickerPopover
              value={shown}
              onValueChange={(_value, parsed) => {
                const hex = parsed.hex.slice(0, 7)
                setColor(hex)
                setPicking(true)
                onColorPreview(hex)
              }}
              swatches={BRAND_SWATCHES}
              triggerShowValue={false}
              triggerLabel={shown.toUpperCase()}
              triggerLabelPosition="right"
            />
          </SettingsRow>
          <Field>
            <SettingsTitle title="Density" status={statuses.density} />
            <SettingsChoice
              label="Density"
              value={density}
              options={DENSITIES}
              onValueChange={(next) => void onSave("density", next)}
            />
            <FieldDescription>
              Where people start. Everyone can change their own.
            </FieldDescription>
          </Field>
          {isSideBySide ? <View className="grow" /> : null}
          <ContrastNote color={shown} />
        </View>
        <View
          style={
            isSideBySide ? { width: width - gap - controlsWidth } : undefined
          }
          className={isSideBySide ? undefined : "self-stretch"}
        >
          <LookPreview
            name={name}
            logo={logo}
            color={shown}
            density={density}
          />
        </View>
      </View>
    </SettingsSection>
  )
}

function LookPreview({
  name,
  logo,
  color,
  density,
}: {
  name: string
  logo: string | null
  color: string
  density: SettingsDensity
}) {
  const report = getBrandReport(color)
  const { theme } = useUniwind()
  const logoIcon = parseNumber(useCSSVariable("--density-icon-18"), 18)

  return (
    <View
      role="img"
      accessibilityLabel={`An invitation to ${name} in ${color}`}
      className="min-h-72 grow items-center justify-center rounded-(--radius-control) bg-hover p-(--density-gap-20)"
    >
      <DensityProvider density={density}>
        <View
          pointerEvents="none"
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          className="w-full max-w-72 items-start gap-(--density-16) rounded-(--radius-surface) bg-surface-3 p-(--density-gap-20) shadow-surface-3"
        >
          <SettingsLogo
            name={name}
            logo={logo}
            color={color}
            size={logoIcon}
            textVariant="lg"
            className="size-(--density-36) rounded-(--radius-control)"
          />
          <View className="gap-(--density-4)">
            <Text variant="h3" weight="semibold">
              Join {name}
            </Text>
            <Text tone="muted">Ada Lovelace invited you to 4 projects.</Text>
          </View>
          {/* The workspace's own color, whatever the app's primary is. */}
          <Button className="self-stretch" style={{ backgroundColor: color }}>
            <Text weight="medium" style={{ color: report.textOn }}>
              Accept invitation
            </Text>
          </Button>
          <Text
            weight="medium"
            className="self-center"
            style={{
              color: theme === "dark" ? report.linkOnDark : report.linkOnLight,
            }}
          >
            Use a different account
          </Text>
        </View>
      </DensityProvider>
    </View>
  )
}

/** Whether people can read what sits on the color, and links in it. */
function ContrastNote({ color }: { color: string }) {
  const { textOn, ratio, isLinkAdjusted } = getBrandReport(color)
  const iconSize = parseNumber(useCSSVariable("--density-icon-14"), 14)
  return (
    <View
      accessibilityLiveRegion="polite"
      className="flex-row items-start gap-(--density-6)"
    >
      <View className="pt-(--density-2)">
        <TextStyle className="text-success-mark">
          <CircleCheckIcon size={iconSize} aria-hidden />
        </TextStyle>
      </View>
      <Text variant="sm" tone="muted" className="min-w-0 flex-1">
        {textOn === "#ffffff" ? "White" : "Black"} text on it reads at{" "}
        <Text variant="sm" tone="muted" tabular>
          {ratio.toFixed(1)}:1
        </Text>
        .{" "}
        {isLinkAdjusted
          ? "Links on white get a darker shade."
          : "Links use it as it is."}
      </Text>
    </View>
  )
}
