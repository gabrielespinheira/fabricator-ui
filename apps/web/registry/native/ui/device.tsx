import * as React from "react"
import { IconProvider } from "@fabricator-ui/icons-react-native"
import { useControllableState } from "@rn-primitives/hooks"
import { cva } from "class-variance-authority"
import { cn } from "cn"
import {
  type LayoutChangeEvent,
  Pressable,
  ScrollView,
  View,
} from "react-native"
import Svg, { Circle, Path, Rect } from "react-native-svg"
import { useResolveClassNames } from "uniwind"

import {
  BROWSER_GLYPHS,
  type BrowserGlyph,
  type BrowserGlyphName,
  DEVICE_GLYPHS,
  type DeviceTab as DeviceTabModel,
  type DeviceVariant,
  getDeviceAddress,
  getHandheldGeometry,
  getHandheldSpec,
  getOpenTab,
  getWindowScale,
  type HandheldVariant,
  isHandheldVariant,
  type SideButton,
  TRAFFIC_LIGHT_GAP,
  TRAFFIC_LIGHT_RIM,
  TRAFFIC_LIGHT_SIZE,
  TRAFFIC_LIGHTS,
  WINDOW_ACTIONS_MIN_WIDTH,
} from "@/registry/fabricator/shared/lib/device-model"
import { useChangeFeedback } from "@/registry/native/lib/feedback"
import { Text, TextStyle } from "@/registry/native/ui/text"

// A device around anything you want to show, as on the website: Safari,
// Chrome and a Windows 11 window draw their toolbars in the interface's
// surfaces, with the browsers' own glyphs; iPhone, iPad and Android draw their hardware in proportions
// measured from the real devices (device-model.ts). React Native has no
// container units, so the device measures its width and sizes every part
// from it. The chrome is a picture, hidden from screen readers.

type DeviceInsets = { top: number; bottom: number }

const NO_INSETS: DeviceInsets = { top: 0, bottom: 0 }
const DeviceInsetsContext = React.createContext<DeviceInsets>(NO_INSETS)

/**
 * What content on a handheld's screen keeps clear of, in points: the status
 * bar at the top and the home indicator at the foot. The website's
 * `--device-inset-top` and `--device-inset-bottom`. Zero in a window.
 */
function useDeviceInsets() {
  return React.use(DeviceInsetsContext)
}

const deviceVariants = cva("cn-device relative", {
  variants: {
    variant: {
      safari: "cn-device-variant-safari",
      chrome: "cn-device-variant-chrome",
      windows: "cn-device-variant-windows",
      iphone: "cn-device-variant-iphone",
      ipad: "cn-device-variant-ipad",
      android: "cn-device-variant-android",
    },
  },
  defaultVariants: { variant: "safari" },
})

// The status bar's glyphs take the text colour, read once for the SVGs.
const statusGlyphVariants = cva("cn-device-status-glyph")

// The share of the bezel the metal band takes, as the website's inset
// shadow draws it.
const BAND_SHARE: Record<HandheldVariant, number> = {
  iphone: 0.22,
  ipad: 0.1,
  android: 0.26,
}

// Glyph heights in shares of the clock's size, as the website's rule sets
// them: Apple's a little under its capitals, Android's larger.
const GLYPH_HEIGHT: Record<HandheldVariant, number> = {
  iphone: 0.66,
  ipad: 0.66,
  android: 0.86,
}
const BATTERY_HEIGHT: Record<HandheldVariant, number> = {
  iphone: 0.8,
  ipad: 0.8,
  android: 0.9,
}

/** A browser tab: its page's title and address, and an icon for its favicon. */
type DeviceTab = DeviceTabModel<React.ReactNode>

// The open tab, for the panels.
const DeviceTabsContext = React.createContext<{
  value: string | undefined
} | null>(null)

class DevicePanelOutsideTabsError extends Error {
  constructor() {
    super("DevicePanel must be inside a Device with tabs.")
    this.name = "DevicePanelOutsideTabsError"
  }
}

type DeviceProps = React.ComponentProps<typeof View> & {
  variant?: DeviceVariant
  /** The page's address in a browser's toolbar: `acme.com/dashboard`. */
  url?: string
  /** Chrome's tab and a Windows title bar. Chrome falls back to the address's host. */
  title?: string
  /** The clock in a phone's or tablet's status bar. */
  time?: string
  /** Draws the status bar over the screen. Turn it off for screenshots that have their own. */
  showStatusBar?: boolean
  /** Tabs in Safari and Chrome, each showing the `DevicePanel` with its value. */
  tabs?: readonly DeviceTab[]
  /** The open tab's value, controlled. */
  value?: string
  /** The tab open at first. The first tab when unset. */
  defaultValue?: string
  /** Called with a tab's value when it opens. */
  onValueChange?: (value: string) => void
}

function Device({
  className,
  variant = "safari",
  url,
  title,
  time = "9:41",
  showStatusBar = true,
  tabs,
  value: valueProp,
  defaultValue,
  onValueChange,
  style,
  onLayout,
  children,
  ...props
}: DeviceProps) {
  const [width, setWidth] = React.useState(0)
  const [value, setValue] = useControllableState({
    prop: valueProp,
    defaultProp: defaultValue ?? tabs?.[0]?.value,
    onChange: (next) => {
      if (next !== undefined) onValueChange?.(next)
    },
  })
  const openTab = getOpenTab(tabs ?? [], value)
  const tabsState = React.useMemo(
    () => (tabs ? { value: openTab?.value } : null),
    [tabs, openTab?.value]
  )
  const handleLayout = React.useCallback(
    (event: LayoutChangeEvent) => {
      setWidth(event.nativeEvent.layout.width)
      onLayout?.(event)
    },
    [onLayout]
  )
  const aspectRatio = isHandheldVariant(variant)
    ? getHandheldSpec(variant).aspectRatio
    : undefined

  return (
    <View
      data-slot="device"
      data-variant={variant}
      className={cn(deviceVariants({ variant }), className)}
      style={[aspectRatio ? { aspectRatio } : null, style]}
      onLayout={handleLayout}
      {...props}
    >
      {width > 0 &&
        (isHandheldVariant(variant) ? (
          <DeviceHandheld
            variant={variant}
            width={width}
            time={time}
            showStatusBar={showStatusBar}
          >
            {children}
          </DeviceHandheld>
        ) : (
          <DeviceWindow
            variant={variant}
            width={width}
            url={openTab?.url ?? url}
            title={title}
            tabs={tabs}
            openValue={openTab?.value}
            onSelect={setValue}
          >
            <DeviceTabsContext value={tabsState}>{children}</DeviceTabsContext>
          </DeviceWindow>
        ))}
    </View>
  )
}

/** One tab's page. Only the open tab's panel renders. */
function DevicePanel({
  value,
  className,
  ...props
}: React.ComponentProps<typeof View> & {
  /** The value of the tab that shows it. */
  value: string
}) {
  const state = React.use(DeviceTabsContext)
  if (!state) throw new DevicePanelOutsideTabsError()
  if (state.value !== value) return null
  return (
    <View
      data-slot="device-panel"
      className={cn("cn-device-panel", className)}
      {...props}
    />
  )
}

function getButtonLayout(
  button: SideButton,
  size: { width: number; height: number; depth: number }
) {
  if (button.side === "top") {
    return {
      top: -size.depth,
      left: button.offset * size.width,
      width: button.length * size.width,
      height: size.depth * 2,
    }
  }
  return {
    top: button.offset * size.height,
    [button.side === "start" ? "left" : "right"]: -size.depth,
    width: size.depth * 2,
    height: button.length * size.height,
  }
}

function DeviceHandheld({
  variant,
  width,
  time,
  showStatusBar,
  children,
}: {
  variant: HandheldVariant
  width: number
  time: string
  showStatusBar: boolean
  children: React.ReactNode
}) {
  const geometry = getHandheldGeometry(variant, width)
  const band = geometry.bezel * BAND_SHARE[variant]
  const screenWidth = width - geometry.bezel * 2
  const insets = React.useMemo(
    () => ({ top: geometry.insetTop, bottom: geometry.insetBottom }),
    [geometry.insetTop, geometry.insetBottom]
  )
  const { camera, homeIndicator } = geometry

  return (
    <>
      {geometry.buttons.map((button, index) => (
        <View
          key={index}
          data-slot="device-button"
          data-side={button.side}
          aria-hidden
          className="cn-device-button absolute"
          style={getButtonLayout(button, {
            width,
            height: geometry.height,
            depth: geometry.buttonDepth,
          })}
        />
      ))}
      <View
        data-slot="device-body"
        data-variant={variant}
        className="cn-device-body flex-1"
        style={{ borderRadius: geometry.radius, padding: band }}
      >
        <View
          className="cn-device-bezel flex-1"
          style={{
            borderRadius: geometry.radius - band,
            padding: geometry.bezel - band,
          }}
        >
          <View
            data-slot="device-screen"
            data-variant={variant}
            className="cn-device-screen flex-1 overflow-hidden"
            style={{ borderRadius: geometry.screenRadius }}
          >
            <DeviceInsetsContext value={insets}>{children}</DeviceInsetsContext>
            {showStatusBar && (
              <DeviceStatusBar
                variant={variant}
                time={time}
                geometry={geometry}
              />
            )}
            <View
              data-slot="device-home-indicator"
              aria-hidden
              pointerEvents="none"
              className="cn-device-home-indicator absolute rounded-full"
              style={{
                bottom: homeIndicator.bottom,
                left: (screenWidth - homeIndicator.width) / 2,
                width: homeIndicator.width,
                height: homeIndicator.height,
              }}
            />
          </View>
        </View>
        <View
          data-slot="device-camera"
          data-shape={camera.shape}
          aria-hidden
          pointerEvents="none"
          className="cn-device-camera absolute items-center justify-center rounded-full"
          style={{
            top: camera.top,
            left: (width - camera.width) / 2,
            width: camera.width,
            height: camera.height,
          }}
        >
          {/* Android's lens: a dark blue disc inside the black ring. */}
          {camera.shape === "hole" && (
            <View
              className="cn-device-camera-lens rounded-full"
              style={{ width: camera.width * 0.5, height: camera.height * 0.5 }}
            />
          )}
        </View>
      </View>
    </>
  )
}

function DeviceStatusBar({
  variant,
  time,
  geometry,
}: {
  variant: HandheldVariant
  time: string
  geometry: ReturnType<typeof getHandheldGeometry>
}) {
  const { color } = useResolveClassNames(statusGlyphVariants())
  const fill = typeof color === "string" ? color : undefined
  const { statusBar } = geometry
  const isIphone = variant === "iphone"
  const glyphHeight = statusBar.text * GLYPH_HEIGHT[variant]
  const batteryHeight = statusBar.text * BATTERY_HEIGHT[variant]

  return (
    <View
      data-slot="device-status-bar"
      data-variant={variant}
      aria-hidden
      pointerEvents="none"
      className="cn-device-status-bar absolute inset-x-0 top-0 flex-row items-center"
      style={{
        height: statusBar.height,
        paddingHorizontal: statusBar.inset,
        gap: statusBar.gap,
        justifyContent: isIphone ? "flex-start" : "space-between",
      }}
    >
      <Text
        data-slot="device-status-time"
        data-variant={variant}
        numberOfLines={1}
        className="cn-device-status-time"
        style={[
          { fontSize: statusBar.text, lineHeight: statusBar.text * 1.2 },
          isIphone ? { flex: 1, textAlign: "center" } : null,
        ]}
      >
        {time}
      </Text>
      <View
        data-slot="device-status-icons"
        className="cn-device-status-icons flex-row items-center"
        style={[
          { gap: statusBar.text * (variant === "android" ? 0.4 : 0.3) },
          isIphone ? { flex: 1, justifyContent: "center" } : null,
        ]}
      >
        {variant === "android" ? (
          <AndroidStatusIcons
            fill={fill}
            height={glyphHeight}
            batteryHeight={batteryHeight}
          />
        ) : (
          <AppleStatusIcons
            fill={fill}
            height={glyphHeight}
            batteryHeight={batteryHeight}
          />
        )}
      </View>
    </View>
  )
}

type GlyphProps = {
  fill: string | undefined
  height: number
  batteryHeight: number
}

// An SVG as tall as `height`, as wide as its view box allows.
function getGlyphSize(viewBox: string, height: number) {
  const [, , boxWidth = 1, boxHeight = 1] = viewBox.split(" ").map(Number)
  return { width: (height * boxWidth) / boxHeight, height }
}

function AppleStatusIcons({ fill, height, batteryHeight }: GlyphProps) {
  const { appleSignal, appleWifi, appleBattery } = DEVICE_GLYPHS
  return (
    <>
      <Svg
        viewBox={appleSignal.viewBox}
        {...getGlyphSize(appleSignal.viewBox, height)}
      >
        {appleSignal.bars.map((bar) => (
          <Rect key={bar.x} {...bar} rx={1} fill={fill} />
        ))}
      </Svg>
      <Svg
        viewBox={appleWifi.viewBox}
        {...getGlyphSize(appleWifi.viewBox, height)}
      >
        {appleWifi.paths.map((path) => (
          <Path key={path} d={path} fill={fill} />
        ))}
      </Svg>
      <BatteryGlyph glyph={appleBattery} fill={fill} height={batteryHeight} />
    </>
  )
}

function AndroidStatusIcons({ fill, height, batteryHeight }: GlyphProps) {
  const { androidSignal, androidWifi, androidBattery } = DEVICE_GLYPHS
  return (
    <>
      <Svg
        viewBox={androidWifi.viewBox}
        {...getGlyphSize(androidWifi.viewBox, height)}
      >
        <Path d={androidWifi.path} fill={fill} />
      </Svg>
      <Svg
        viewBox={androidSignal.viewBox}
        {...getGlyphSize(androidSignal.viewBox, height)}
      >
        <Path d={androidSignal.path} fill={fill} />
      </Svg>
      <BatteryGlyph glyph={androidBattery} fill={fill} height={batteryHeight} />
    </>
  )
}

type BatteryRect = {
  x: number
  y: number
  width: number
  height: number
  radius: number
}

// The shell and cap a faint step of the text colour, the charge solid.
function BatteryGlyph({
  glyph,
  fill,
  height,
}: {
  glyph: {
    viewBox: string
    shell: BatteryRect
    level: BatteryRect
    cap: BatteryRect
  }
  fill: string | undefined
  height: number
}) {
  const { shell, level, cap } = glyph
  return (
    <Svg viewBox={glyph.viewBox} {...getGlyphSize(glyph.viewBox, height)}>
      <Rect
        x={shell.x}
        y={shell.y}
        width={shell.width}
        height={shell.height}
        rx={shell.radius}
        fill="none"
        stroke={fill}
        strokeOpacity={0.4}
      />
      <Rect
        x={level.x}
        y={level.y}
        width={level.width}
        height={level.height}
        rx={level.radius}
        fill={fill}
      />
      <Rect
        x={cap.x}
        y={cap.y}
        width={cap.width}
        height={cap.height}
        rx={cap.radius}
        fill={fill}
        opacity={0.4}
      />
    </Svg>
  )
}

// Sizes in the window's pixels: real size at 1280 points wide, in step
// below it (getWindowScale), as the website's --device-px.
type WindowScale = (pixels: number) => number

const WINDOW_TAB_MIN_SIZE = 24

// The browsers' glyphs rest muted; Windows' app icon takes the primary
// colour. Read once per window for the SVGs.
const toolbarGlyphVariants = cva("cn-device-toolbar-glyph")
const appGlyphVariants = cva("cn-device-title-bar-icon")

function useResolvedColor(className: string) {
  const { color } = useResolveClassNames(className)
  return typeof color === "string" ? color : undefined
}

// A browser's glyph (device-model.ts) on its 20-unit grid, `size` points
// square; its lines scale with it.
function Glyph({
  name,
  size,
  color,
  "data-slot": slot,
}: {
  name: BrowserGlyphName
  size: number
  color: string | undefined
  "data-slot"?: string
}) {
  const glyph: BrowserGlyph = BROWSER_GLYPHS[name]
  return (
    <Svg viewBox="0 0 20 20" width={size} height={size} data-slot={slot}>
      {glyph.stroke.map((path) => (
        <Path
          key={path}
          d={path}
          fill="none"
          stroke={color}
          strokeWidth={glyph.weight}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ))}
      {glyph.fill?.map((path) => (
        <Path key={path} d={path} fill={color} />
      ))}
    </Svg>
  )
}

function DeviceWindow({
  variant,
  width,
  url,
  title,
  tabs,
  openValue,
  onSelect,
  children,
}: {
  variant: Exclude<DeviceVariant, HandheldVariant>
  width: number
  url: string | undefined
  title: string | undefined
  tabs: readonly DeviceTab[] | undefined
  openValue: string | undefined
  onSelect: (value: string) => void
  children: React.ReactNode
}) {
  const scale = getWindowScale(width)
  const px = React.useCallback((pixels: number) => pixels * scale, [scale])
  const hasActions = width >= WINDOW_ACTIONS_MIN_WIDTH
  const ink = useResolvedColor(toolbarGlyphVariants())
  const tabList =
    tabs && tabs.length > 0 && variant !== "windows" ? (
      <DeviceTabList
        variant={variant}
        tabs={tabs}
        value={openValue}
        px={px}
        ink={ink}
        hasActions={hasActions}
        onSelect={onSelect}
      />
    ) : null

  return (
    <View
      data-slot="device-body"
      data-variant={variant}
      // In a device given a height, the window and its page fill it.
      className="cn-device-body shrink grow overflow-hidden"
      // The system's own corner, scaled with the chrome: macOS draws 10px,
      // Windows 11 8px, in every shape.
      style={{ borderRadius: px(variant === "windows" ? 8 : 10) }}
    >
      {variant === "safari" && (
        <SafariToolbar
          url={url}
          width={width}
          px={px}
          ink={ink}
          hasActions={hasActions}
        />
      )}
      {variant === "safari" && tabList && (
        // Rides up over the toolbar's hairline so the open tab joins the
        // toolbar; the others draw the line again.
        <View
          data-slot="device-tab-bar"
          className="cn-device-tab-bar flex-row items-stretch"
          style={{
            height: px(28),
            marginTop: -1,
          }}
        >
          {tabList}
        </View>
      )}
      {variant === "chrome" && (
        <ChromeToolbar
          url={url}
          title={title}
          px={px}
          ink={ink}
          hasActions={hasActions}
          tabList={tabList}
        />
      )}
      {variant === "windows" && <WindowsTitleBar title={title} px={px} />}
      <View
        data-slot="device-screen"
        data-variant={variant}
        className="cn-device-screen relative shrink grow overflow-hidden"
      >
        {children}
      </View>
    </View>
  )
}

// Tabs as the browser draws them. Chrome's sit on the strip's floor, the
// open one in the toolbar's colour with a 10px top corner, the others
// clear with a hairline between them that gives way beside the open tab.
// Safari's are flat and fill the tab bar, divided the same way, the open one
// in the toolbar's colour so it reads as part of it. A press opens a tab,
// with the tabs' note.
function DeviceTabList({
  variant,
  tabs,
  value,
  px,
  ink,
  hasActions,
  onSelect,
}: {
  variant: "safari" | "chrome"
  tabs: readonly DeviceTab[]
  value: string | undefined
  px: WindowScale
  ink: string | undefined
  hasActions: boolean
  onSelect: (value: string) => void
}) {
  const request = useChangeFeedback(value)
  const isChrome = variant === "chrome"
  const fontSize = px(12)
  // Tabs keep the chrome's proportions at any size; a touch reaches past a
  // short tab's edges so it still takes a 24-point press.
  const tabHeight = px(isChrome ? 32 : 28)
  const slop = Math.max(0, (WINDOW_TAB_MIN_SIZE - tabHeight) / 2)
  const hitSlop = { top: slop, bottom: slop }
  const dividerHeight = px(isChrome ? 18 : 14)
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      role="tablist"
      aria-label="Open tabs"
      data-slot="device-tabs"
      data-variant={variant}
      className="cn-device-tabs min-w-0"
      style={
        isChrome
          ? { flexGrow: 0, flexShrink: 1, alignSelf: "stretch" }
          : { flex: 1 }
      }
      contentContainerStyle={
        isChrome ? { alignItems: "flex-end" } : { flexGrow: 1 }
      }
    >
      {tabs.map((tab, index) => {
        const isOpen = tab.value === value
        const hasDivider =
          !isOpen && index > 0 && tabs[index - 1]?.value !== value
        return (
          <Pressable
            key={tab.value}
            role="tab"
            aria-selected={isOpen}
            accessibilityLabel={tab.title}
            data-slot="device-tab"
            data-variant={variant}
            data-state={isOpen ? "active" : "inactive"}
            className="cn-device-tab min-w-0 flex-row items-center"
            style={
              isChrome
                ? {
                    height: tabHeight,
                    minWidth: Math.max(px(40), WINDOW_TAB_MIN_SIZE),
                    width: px(240),
                    flexShrink: 1,
                    paddingHorizontal: px(12),
                    gap: px(8),
                    borderTopLeftRadius: px(10),
                    borderTopRightRadius: px(10),
                  }
                : {
                    flex: 1,
                    height: tabHeight,
                    minWidth: Math.max(px(36), WINDOW_TAB_MIN_SIZE),
                    justifyContent: "center",
                    paddingHorizontal: px(10),
                    gap: px(8),
                  }
            }
            hitSlop={hitSlop}
            onPress={() => {
              if (isOpen) return
              request(tab.value)
              onSelect(tab.value)
            }}
          >
            {hasDivider && (
              <View
                data-slot="device-tab-divider"
                className="cn-device-tab-divider absolute left-0"
                style={{
                  width: 1,
                  height: dividerHeight,
                  top: (tabHeight - dividerHeight) / 2 - (isChrome ? px(2) : 0),
                }}
              />
            )}
            <View data-slot="device-tab-icon" className="cn-device-tab-icon">
              {tab.icon ? (
                <IconProvider size={px(16)}>{tab.icon}</IconProvider>
              ) : (
                <Glyph name="globe" size={px(16)} color={ink} />
              )}
            </View>
            <Text
              numberOfLines={1}
              data-slot="device-tab-title"
              data-state={isOpen ? "active" : "inactive"}
              className="cn-device-tab-title cn-device-tab-text flex-shrink"
              style={{ fontSize, lineHeight: fontSize * 1.3 }}
            >
              {tab.title}
            </Text>
            {isChrome && hasActions && (
              <View className="ml-auto shrink-0">
                <Glyph
                  name="chromeClose"
                  size={px(16)}
                  color={ink}
                  data-slot="device-tab-close"
                />
              </View>
            )}
          </Pressable>
        )
      })}
    </ScrollView>
  )
}

// Lights, the gap after them, the sidebar glyph and its gap, and back and
// forward close together, as the website's grid reserves.
const SAFARI_ACTIONS_WIDTH =
  TRAFFIC_LIGHT_SIZE * 3 + TRAFFIC_LIGHT_GAP * 2 + 24 + 20 + 16 + 20 * 2 + 8

// macOS's close, minimise and zoom: discs with their darker rims, drawn as
// one picture so they stay round at any window size. A phone has no
// pointer to hover them, so the marks stay off.
const LIGHT_STEP = TRAFFIC_LIGHT_SIZE + TRAFFIC_LIGHT_GAP
const LIGHTS_WIDTH = TRAFFIC_LIGHTS.length * LIGHT_STEP - TRAFFIC_LIGHT_GAP

function TrafficLights({ px }: { px: WindowScale }) {
  return (
    <View
      data-slot="device-traffic-lights"
      className="cn-device-traffic-lights flex-row items-center"
    >
      <Svg
        width={px(LIGHTS_WIDTH)}
        height={px(TRAFFIC_LIGHT_SIZE)}
        viewBox={`0 0 ${LIGHTS_WIDTH} ${TRAFFIC_LIGHT_SIZE}`}
      >
        {TRAFFIC_LIGHTS.map((light, index) => (
          <Circle
            key={light.name}
            cx={index * LIGHT_STEP + TRAFFIC_LIGHT_SIZE / 2}
            cy={TRAFFIC_LIGHT_SIZE / 2}
            r={(TRAFFIC_LIGHT_SIZE - TRAFFIC_LIGHT_RIM) / 2}
            fill={light.fill}
            stroke={light.rim}
            strokeWidth={TRAFFIC_LIGHT_RIM}
          />
        ))}
      </Svg>
    </View>
  )
}

function ToolbarGlyphs({
  names,
  px,
  ink,
  gap,
}: {
  names: readonly BrowserGlyphName[]
  px: WindowScale
  ink: string | undefined
  gap: number
}) {
  return (
    <View
      data-slot="device-toolbar-actions"
      className="cn-device-toolbar-actions flex-row items-center"
      style={{ gap: px(gap) }}
    >
      {names.map((name) => (
        <Glyph key={name} name={name} size={px(20)} color={ink} />
      ))}
    </View>
  )
}

function DeviceAddress({
  variant,
  url,
  placeholder,
  px,
  ink,
  leading,
  trailing,
}: {
  variant: "safari" | "chrome"
  url: string | undefined
  placeholder: string
  px: WindowScale
  ink: string | undefined
  leading: BrowserGlyphName
  trailing: BrowserGlyphName
}) {
  const address = getDeviceAddress(url)
  const isSafari = variant === "safari"
  const fontSize = px(isSafari ? 13 : 14)
  const iconSize = px(isSafari ? 16 : 18)
  return (
    <View
      data-slot="device-address"
      data-variant={variant}
      className="cn-device-address min-w-0 flex-row items-center"
      style={{
        height: px(isSafari ? 32 : 34),
        paddingHorizontal: px(isSafari ? 10 : 12),
        gap: px(6),
        borderRadius: isSafari ? px(8) : undefined,
      }}
    >
      <Glyph
        name={leading}
        size={leading === "safariLock" ? px(13) : iconSize}
        color={ink}
        data-slot="device-address-icon"
      />
      <Text
        data-slot="device-address-text"
        data-variant={variant}
        numberOfLines={1}
        className="cn-device-address-text min-w-0 flex-1"
        style={{ fontSize, lineHeight: fontSize * 1.3 }}
      >
        {address ? (
          <>
            {/* A nested Text takes the default size; it keeps the field's. */}
            <Text
              data-slot="device-address-host"
              className="cn-device-address-host"
              style={{ fontSize, lineHeight: fontSize * 1.3 }}
            >
              {address.host}
            </Text>
            {address.path}
          </>
        ) : (
          placeholder
        )}
      </Text>
      <Glyph
        name={trailing}
        size={iconSize}
        color={ink}
        data-slot="device-address-icon"
      />
    </View>
  )
}

// Safari on macOS 15: the window controls, the sidebar and history buttons,
// the address field in the middle, then share, new tab and the tab overview.
function SafariToolbar({
  url,
  width,
  px,
  ink,
  hasActions,
}: {
  url: string | undefined
  width: number
  px: WindowScale
  ink: string | undefined
  hasActions: boolean
}) {
  // The address takes up to 480px in the middle, what the sides leave it,
  // as the website's grid gives it; set as a width, which Yoga keeps.
  const addressWidth = Math.max(
    0,
    Math.min(
      px(480),
      width - px(20) * 2 - px(12) * 2 - px(SAFARI_ACTIONS_WIDTH) * 2
    )
  )
  return (
    <View
      data-slot="device-toolbar"
      data-variant="safari"
      aria-hidden
      className="cn-device-toolbar flex-row items-center"
      style={{ height: px(52), paddingHorizontal: px(20), gap: px(12) }}
    >
      <View
        data-slot="device-toolbar-start"
        className="cn-device-toolbar-start flex-row items-center"
        style={
          hasActions
            ? { flex: 1, gap: px(24), minWidth: px(SAFARI_ACTIONS_WIDTH) }
            : undefined
        }
      >
        <TrafficLights px={px} />
        {hasActions && (
          <View className="flex-row items-center" style={{ gap: px(16) }}>
            <Glyph name="safariSidebar" size={px(20)} color={ink} />
            <View
              data-slot="device-toolbar-history"
              className="cn-device-toolbar-history flex-row items-center"
              style={{ gap: px(8) }}
            >
              <Glyph name="safariBack" size={px(20)} color={ink} />
              <Glyph name="safariForward" size={px(20)} color={ink} />
            </View>
          </View>
        )}
      </View>
      <View
        className="min-w-0"
        style={hasActions ? { width: addressWidth } : { flex: 1 }}
      >
        <DeviceAddress
          variant="safari"
          url={url}
          placeholder="Search or enter website name"
          px={px}
          ink={ink}
          leading="safariLock"
          trailing="safariReload"
        />
      </View>
      {hasActions && (
        <View
          className="flex-1 flex-row justify-end"
          style={{ minWidth: px(SAFARI_ACTIONS_WIDTH) }}
        >
          <ToolbarGlyphs
            names={["safariShare", "safariNewTab", "safariTabOverview"]}
            px={px}
            ink={ink}
            gap={16}
          />
        </View>
      )}
    </View>
  )
}

// Chrome on macOS: the window controls and the tabs in the tab strip, then
// history, the omnibox, the profile and the menu.
function ChromeToolbar({
  url,
  title,
  px,
  ink,
  hasActions,
  tabList,
}: {
  url: string | undefined
  title: string | undefined
  px: WindowScale
  ink: string | undefined
  hasActions: boolean
  tabList: React.ReactNode
}) {
  const tabTitle = title?.trim() || getDeviceAddress(url)?.host || "New Tab"
  const tabFont = px(12)
  return (
    <View>
      <TextStyle className="cn-device-toolbar-text">
        <View
          data-slot="device-tab-strip"
          className="cn-device-tab-strip flex-row items-end"
          style={{
            height: px(38),
            gap: px(18),
            paddingLeft: px(16),
          }}
        >
          <View aria-hidden className="self-center">
            <TrafficLights px={px} />
          </View>
          {tabList ?? (
            <View
              data-slot="device-tab"
              data-variant="chrome"
              data-state="active"
              aria-hidden
              className="cn-device-tab min-w-0 flex-row items-center"
              style={{
                height: px(32),
                width: px(240),
                maxWidth: "45%",
                paddingHorizontal: px(12),
                gap: px(8),
                borderTopLeftRadius: px(10),
                borderTopRightRadius: px(10),
              }}
            >
              <View data-slot="device-tab-icon" className="cn-device-tab-icon">
                <Glyph name="globe" size={px(16)} color={ink} />
              </View>
              <Text
                numberOfLines={1}
                data-slot="device-tab-title"
                data-state="active"
                className="cn-device-tab-title cn-device-tab-text flex-1"
                style={{ fontSize: tabFont, lineHeight: tabFont * 1.3 }}
              >
                {tabTitle}
              </Text>
              {hasActions && (
                <Glyph
                  name="chromeClose"
                  size={px(16)}
                  color={ink}
                  data-slot="device-tab-close"
                />
              )}
            </View>
          )}
          {hasActions && (
            <View
              data-slot="device-tab-new"
              aria-hidden
              className="cn-device-tab-new items-center justify-center self-center"
              style={{ width: px(28), height: px(28) }}
            >
              <Glyph name="chromeNewTab" size={px(20)} color={ink} />
            </View>
          )}
        </View>
        <View
          data-slot="device-toolbar"
          data-variant="chrome"
          aria-hidden
          className="cn-device-toolbar flex-row items-center"
          style={{ height: px(44), paddingHorizontal: px(12), gap: px(12) }}
        >
          {hasActions && (
            <ToolbarGlyphs
              names={["chromeBack", "chromeForward", "chromeReload"]}
              px={px}
              ink={ink}
              gap={12}
            />
          )}
          <View className="min-w-0 flex-1">
            <DeviceAddress
              variant="chrome"
              url={url}
              placeholder="Search Google or type a URL"
              px={px}
              ink={ink}
              leading="chromeTune"
              trailing="chromeStar"
            />
          </View>
          {hasActions && (
            <View
              data-slot="device-toolbar-actions"
              className="cn-device-toolbar-actions flex-row items-center"
              style={{ gap: px(12) }}
            >
              <View
                data-slot="device-profile"
                className="cn-device-profile rounded-full"
                style={{ width: px(22), height: px(22) }}
              />
              <Glyph name="chromeMenu" size={px(20)} color={ink} />
            </View>
          )}
        </View>
      </TextStyle>
    </View>
  )
}

// A Windows 11 window: the app's icon and title, then minimise, maximise and
// close, drawn as Windows draws them, in hairlines.
function WindowsTitleBar({
  title,
  px,
}: {
  title: string | undefined
  px: WindowScale
}) {
  const { windowsMinimize, windowsMaximize, windowsClose } = DEVICE_GLYPHS
  const stroke = useResolvedColor(statusGlyphVariants())
  const accent = useResolvedColor(appGlyphVariants())
  const fontSize = px(12)
  return (
    <View
      data-slot="device-title-bar"
      aria-hidden
      className="cn-device-title-bar flex-row items-center"
      style={{ height: px(32), gap: px(10), paddingLeft: px(12) }}
    >
      <Glyph name="windowsApp" size={px(16)} color={accent} />
      <Text
        numberOfLines={1}
        className="cn-device-title-bar-text min-w-0 flex-1"
        style={{ fontSize, lineHeight: fontSize * 1.3 }}
      >
        {title}
      </Text>
      {/* A unit of the glyphs' 10-unit grid is px(1) points; the line stays
          one point wide at any scale, as Windows draws it. */}
      <View
        data-slot="device-window-controls"
        className="cn-device-window-controls h-full flex-row"
      >
        {[windowsMinimize, windowsMaximize, windowsClose].map((glyph) => (
          <View
            key={glyph.path}
            className="h-full items-center justify-center"
            style={{ width: px(46) }}
          >
            <Svg viewBox={glyph.viewBox} width={px(10)} height={px(10)}>
              <Path
                d={glyph.path}
                fill="none"
                stroke={stroke}
                strokeWidth={1 / px(1)}
              />
            </Svg>
          </View>
        ))}
      </View>
    </View>
  )
}

export { Device, DevicePanel, deviceVariants, useDeviceInsets }
export type { DeviceProps, DeviceTab }
