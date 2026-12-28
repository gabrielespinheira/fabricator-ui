import * as React from "react"
import {
  ArrowRightIcon,
  BellIcon,
  GaugeIcon,
  HouseIcon,
  IconProvider,
  MonitorIcon,
  MoonIcon,
  Rows3Icon,
  SettingsIcon,
  ShapesIcon,
  ShuffleIcon,
  SquareRoundCornerIcon,
  SunIcon,
  TypeIcon,
  Volume2Icon,
  VolumeXIcon,
} from "@fabricator-ui/icons-react-native"
import { cn } from "cn"
import { BackHandler, Linking, useWindowDimensions, View } from "react-native"
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated"
import { scheduleOnRN } from "react-native-worklets"

import { shuffleTheme } from "@/lib/shuffle-theme"
import type { DensityName } from "@/registry/fabricator/density"
import {
  DENSITY_OPTIONS,
  MOTION_OPTIONS,
  RADIUS_OPTIONS,
} from "@/registry/fabricator/look-presets"
import { getRoleRadius } from "@/registry/fabricator/radius"
import { SPINNERS } from "@/registry/fabricator/shared/lib/spinner-model"
import { tintToHex } from "@/registry/fabricator/surface-tint"
import { useMotion } from "@/registry/native/lib/motion"
import { Button } from "@/registry/native/ui/button"
import { useControlSize } from "@/registry/native/ui/density"
import { toast } from "@/registry/native/ui/sonner"
import { Spinner } from "@/registry/native/ui/spinner"
import { Switch } from "@/registry/native/ui/switch"
import { Text } from "@/registry/native/ui/text"
import { ToggleGroup, ToggleGroupItem } from "@/registry/native/ui/toggle-group"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/registry/native/ui/tooltip"

import {
  LookCell,
  LookField,
  LookRow,
  LookStrip,
  LookTiles,
} from "./look-choices"
import { PrimaryField, SurfaceField } from "./look-colours"
import { FONT_FAMILIES } from "./look-fonts"
import { LoaderPreview } from "./look-loader"
import { getSetupUrl } from "./look-model"
import { SegmentedControl } from "./shell/segmented-control"
import { useThemeSettings } from "./theme"

const THEME_OPTIONS = [
  { value: "light", label: "Light", icon: <SunIcon /> },
  { value: "system", label: "System", icon: <MonitorIcon /> },
  { value: "dark", label: "Dark", icon: <MoonIcon /> },
] as const
const ICON_OPTIONS = [
  { value: "outline", label: "Outline" },
  { value: "fill", label: "Fill" },
  { value: "duotone", label: "Duotone" },
] as const
const LOADER_OPTIONS = [
  { value: "skeleton", label: "Skeleton" },
  { value: "blueprint", label: "Blueprint" },
] as const

function ThemeField() {
  const { themeChoice, setThemeChoice } = useThemeSettings()
  return (
    <LookRow label="Theme">
      <SegmentedControl
        label="Theme"
        options={THEME_OPTIONS}
        value={themeChoice}
        onChange={setThemeChoice}
      />
    </LookRow>
  )
}

function RadiusField() {
  const { look, setLook } = useThemeSettings()
  const { height } = useControlSize()
  return (
    <LookTiles
      label="Radius"
      options={RADIUS_OPTIONS}
      value={look.radius}
      onChange={(radius) => setLook({ ...look, radius })}
      // A card's corner at half its size, where the sizes differ most.
      preview={(radius, isSelected) => (
        <View
          className={cn(
            "corner-curve h-6 w-9 border-s-[1.5px] border-t-[1.5px]",
            isSelected ? "border-foreground" : "border-muted-foreground"
          )}
          style={{
            borderTopStartRadius: getRoleRadius(radius, "card", height) / 2,
          }}
        />
      )}
    />
  )
}

const DENSITY_GAPS: Record<DensityName, number> = {
  compact: 3,
  default: 5,
  spacious: 7,
}

function DensityField() {
  const { look, setLook } = useThemeSettings()
  return (
    <LookTiles
      label="Density"
      options={DENSITY_OPTIONS}
      value={look.density}
      onChange={(density) => setLook({ ...look, density })}
      preview={(density, isSelected) => (
        <View className="w-10" style={{ gap: DENSITY_GAPS[density] }}>
          {["w-full", "w-3/4", "w-5/6"].map((width) => (
            <View
              key={width}
              className={cn(
                "h-[3px] rounded-full",
                isSelected ? "bg-foreground/70" : "bg-foreground/40",
                width
              )}
            />
          ))}
        </View>
      )}
    />
  )
}

function IconsField() {
  const { look, setLook } = useThemeSettings()
  return (
    <LookTiles
      label="Icons"
      options={ICON_OPTIONS}
      value={look.iconStyle}
      onChange={(iconStyle) => setLook({ ...look, iconStyle })}
      preview={(variant) => (
        <IconProvider variant={variant}>
          <View className="flex-row gap-(--density-8)">
            <HouseIcon />
            <BellIcon />
            <SettingsIcon />
          </View>
        </IconProvider>
      )}
    />
  )
}

function FontField() {
  const { look, setLook, fonts } = useThemeSettings()
  return (
    <LookTiles
      label="Font"
      options={fonts}
      value={look.font}
      onChange={(font) => setLook({ ...look, font, fontHeading: undefined })}
      preview={(font, isSelected) => (
        <Text
          variant="h3"
          tone={isSelected ? "default" : "muted"}
          style={{ fontFamily: FONT_FAMILIES[font] }}
        >
          Ag
        </Text>
      )}
    />
  )
}

function SpeedField() {
  const { look, setLook } = useThemeSettings()
  return (
    <LookField label="Speed">
      <SegmentedControl
        label="Speed"
        fill
        options={MOTION_OPTIONS}
        value={look.motion}
        onChange={(motion) => setLook({ ...look, motion })}
      />
    </LookField>
  )
}

function SpinnerField() {
  const { look, setLook } = useThemeSettings()
  const selected = SPINNERS.findIndex(({ value }) => value === look.spinner)
  return (
    <LookField label="Spinner" value={SPINNERS[selected]?.label}>
      <LookStrip
        label="Spinner"
        count={SPINNERS.length}
        selectedIndex={selected}
        hasFill
      >
        {(isReached) =>
          SPINNERS.map(({ value, label }, index) => (
            <LookCell
              key={value}
              label={`Spinner: ${label}`}
              isSelected={value === look.spinner}
              onPress={() => setLook({ ...look, spinner: value })}
              className={value === look.spinner ? "bg-active" : undefined}
            >
              {/* Every dot is a view: under 20pt a spinner draws fewer. */}
              {isReached(index) ? (
                <Spinner
                  variant={value}
                  size={18}
                  animated={value === look.spinner}
                  aria-hidden
                />
              ) : null}
            </LookCell>
          ))
        }
      </LookStrip>
    </LookField>
  )
}

function LoaderField() {
  const { look, setLook } = useThemeSettings()
  return (
    <LookTiles
      label="Loader"
      options={LOADER_OPTIONS}
      value={look.loader}
      onChange={(loader) => setLook({ ...look, loader })}
      preview={(loader) => <LoaderPreview loader={loader} />}
    />
  )
}

function SoundField() {
  const { isSoundOn, setIsSoundOn } = useThemeSettings()
  return (
    <LookRow label="Sound">
      <Switch
        accessibilityLabel="Sound"
        checked={isSoundOn}
        onCheckedChange={setIsSoundOn}
      />
    </LookRow>
  )
}

function PrimaryDot({ className }: { className?: string }) {
  return (
    <View
      className={cn(
        "size-4 rounded-full border border-foreground/25 bg-primary",
        className
      )}
    />
  )
}

function SurfaceTile({ className }: { className?: string }) {
  const { look } = useThemeSettings()
  return (
    <View
      className={cn(
        "corner-curve size-4 rounded-[5px] border border-foreground/25",
        className
      )}
      style={{ backgroundColor: tintToHex(look.surface) }}
    />
  )
}

/** The primary colour over the surface it sits on. */
function ColoursIcon() {
  return (
    <View className="size-5">
      <SurfaceTile className="absolute start-0 top-0" />
      <View className="absolute end-0 bottom-0 rounded-full bg-surface-3 p-0.5">
        <PrimaryDot className="size-3" />
      </View>
    </View>
  )
}

function ThemeIcon() {
  return useThemeSettings().theme.isDark ? <MoonIcon /> : <SunIcon />
}

function SoundIcon() {
  return useThemeSettings().isSoundOn ? <Volume2Icon /> : <VolumeXIcon />
}

type Tool = {
  label: string
  Icon: React.ComponentType
  fields: readonly React.ComponentType[]
}

/** A tool per setting, in the website's order. */
const TOOLS: readonly Tool[] = [
  { label: "Colour", Icon: PrimaryDot, fields: [PrimaryField] },
  { label: "Surface", Icon: SurfaceTile, fields: [SurfaceField] },
  { label: "Theme", Icon: ThemeIcon, fields: [ThemeField] },
  { label: "Radius", Icon: SquareRoundCornerIcon, fields: [RadiusField] },
  { label: "Density", Icon: Rows3Icon, fields: [DensityField] },
  { label: "Icons", Icon: ShapesIcon, fields: [IconsField] },
  { label: "Font", Icon: TypeIcon, fields: [FontField] },
  {
    label: "Motion",
    Icon: GaugeIcon,
    fields: [SpeedField, SpinnerField, LoaderField],
  },
  { label: "Sound", Icon: SoundIcon, fields: [SoundField] },
]

/** The same settings in four, so a phone keeps one row of 44pt targets. */
const PHONE_TOOLS: readonly Tool[] = [
  {
    label: "Colour",
    Icon: ColoursIcon,
    fields: [ThemeField, PrimaryField, SurfaceField],
  },
  {
    label: "Shape",
    Icon: SquareRoundCornerIcon,
    fields: [RadiusField, DensityField, IconsField],
  },
  { label: "Font", Icon: TypeIcon, fields: [FontField] },
  {
    label: "Motion",
    Icon: GaugeIcon,
    fields: [SpeedField, SpinnerField, LoaderField, SoundField],
  },
]

/**
 * The open tool's settings. The height glides from one tool's to the next's, so
 * the page below never drops and comes back.
 */
const ToolPanel = React.memo(function ToolPanel({
  tool,
}: {
  tool: Tool | undefined
}) {
  const motion = useMotion("disclosure")
  const height = useSharedValue(0)
  // The last tool stays drawn while the panel closes.
  const [shown, setShown] = React.useState(tool)
  if (tool && tool !== shown) setShown(tool)
  const measured = React.useRef<{ tool?: Tool; height: number }>({ height: 0 })

  const unmount = () => {
    measured.current = { height: 0 }
    setShown(undefined)
  }
  const glide = React.useEffectEvent((to: number) => {
    const isOpening = to > 0
    height.set(
      withTiming(
        to,
        {
          duration: motion.isReduced
            ? 0
            : isOpening
              ? motion.enterMs
              : motion.exitMs,
          easing: isOpening ? motion.enterEasing : motion.exitEasing,
        },
        (isFinished) => {
          if (isFinished && !isOpening) scheduleOnRN(unmount)
        }
      )
    )
  })
  React.useEffect(() => {
    if (!tool) glide(0)
    // Reopened before it had closed: its content is still there, and measured.
    else if (measured.current.tool === tool) glide(measured.current.height)
  }, [tool])

  const style = useAnimatedStyle(() => ({ height: height.get() }))
  return (
    <Animated.View
      role="region"
      accessibilityLabel={shown?.label}
      accessibilityElementsHidden={!tool}
      importantForAccessibility={tool ? "auto" : "no-hide-descendants"}
      pointerEvents={tool ? "auto" : "none"}
      className="overflow-hidden"
      style={style}
    >
      {shown ? (
        <View
          key={shown.label}
          className="absolute inset-x-0 top-0 gap-(--density-16) px-(--density-12) pt-(--density-8) pb-(--density-12)"
          onLayout={(event) => {
            const isNew = measured.current.tool !== shown
            const next = event.nativeEvent.layout.height
            measured.current = { tool: shown, height: next }
            if (!tool) return
            if (isNew) glide(next)
            // Custom's sliders opening inside, or a new density: keep up with it.
            else height.set(next)
          }}
        >
          {shown.fields.map((Field, index) => (
            <Field key={index} />
          ))}
        </View>
      ) : null}
    </Animated.View>
  )
})

// Ten 44pt targets, the setup link and the bar's inset.
const FULL_BAR_WIDTH = 580

/**
 * The look in one row, as on the website: a button per setting, or per group of
 * them where a row of settings can't hold 44pt targets. The chosen one's
 * options open under the row.
 */
export function LookBar() {
  const window = useWindowDimensions()
  const [width, setWidth] = React.useState(window.width)
  const tools = width < FULL_BAR_WIDTH ? PHONE_TOOLS : TOOLS
  const {
    look,
    setLook,
    theme,
    setThemeChoice,
    isSoundOn,
    setIsSoundOn,
    fonts,
  } = useThemeSettings()
  const [openLabel, setOpenLabel] = React.useState<string>()
  const openTool = tools.find(({ label }) => label === openLabel)
  const isOpen = openTool !== undefined
  // The pressed tool lights up first, before its settings have rendered.
  const panelTool = React.useDeferredValue(openTool)

  React.useEffect(() => {
    if (!isOpen) return
    const subscription = BackHandler.addEventListener(
      "hardwareBackPress",
      () => {
        setOpenLabel(undefined)
        return true
      }
    )
    return () => subscription.remove()
  }, [isOpen])

  function shuffle() {
    const { mode, sound, ...next } = shuffleTheme(look, Math.random, fonts)
    setLook({ ...look, ...next })
    setIsSoundOn(sound)
    if (mode !== theme.mode) setThemeChoice(mode)
  }

  return (
    <View
      className="corner-curve rounded-(--radius-wrap) bg-surface-3 shadow-surface-3"
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
      onAccessibilityEscape={() => setOpenLabel(undefined)}
    >
      <View
        className="flex-row items-center p-1"
        role="toolbar"
        accessibilityLabel="Your look"
      >
        <ToggleGroup
          accessibilityLabel="Settings"
          className="self-auto"
          style={{ flex: tools.length }}
          spacing={0.5}
          value={openLabel ? [openLabel] : []}
          onValueChange={([next]) => setOpenLabel(next)}
        >
          {tools.map(({ label, Icon }) => (
            <Tooltip key={label} className="flex-1">
              <TooltipTrigger
                accessibilityLabel={label}
                aria-expanded={label === openLabel}
                render={
                  <ToggleGroupItem
                    value={label}
                    className="h-11 min-w-0 px-0"
                  />
                }
              >
                <Icon />
              </TooltipTrigger>
              <TooltipContent>{label}</TooltipContent>
            </Tooltip>
          ))}
        </ToggleGroup>
        <Tooltip className="flex-1">
          <TooltipTrigger
            accessibilityLabel="Shuffle look"
            onPress={shuffle}
            render={
              <Button
                size="icon"
                variant="ghost"
                className="h-11 w-full min-w-0"
              />
            }
          >
            <ShuffleIcon />
          </TooltipTrigger>
          <TooltipContent>Shuffle look</TooltipContent>
        </Tooltip>
        <Button
          variant="ghost"
          accessibilityLabel="Use this look"
          className="h-11 px-(--density-8)"
          onPress={() => {
            void Linking.openURL(getSetupUrl(look, isSoundOn)).catch(() =>
              toast("Couldn’t open the setup page.")
            )
          }}
        >
          {/* The words go first, then the arrow comes back in their place. */}
          {width >= 320 ? <Text variant="sm">Use this look</Text> : null}
          {width >= 350 || width < 320 ? <ArrowRightIcon /> : null}
        </Button>
      </View>
      <ToolPanel tool={panelTool} />
    </View>
  )
}
