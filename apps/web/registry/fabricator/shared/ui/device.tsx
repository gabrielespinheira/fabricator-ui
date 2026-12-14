"use client"

import * as React from "react"
import { cva } from "class-variance-authority"
import { cn } from "cn"

import { usePointerFocus } from "@/registry/bases/__base__/hooks/use-pointer-focus"
import {
  BROWSER_GLYPHS,
  DEVICE_GLYPHS,
  getButtonStyle,
  getDeviceAddress,
  getDeviceStyle,
  getHandheldSpec,
  getOpenTab,
  getTabTargetIndex,
  isHandheldVariant,
  TRAFFIC_LIGHT_GAP,
  TRAFFIC_LIGHT_RIM,
  TRAFFIC_LIGHT_SIZE,
  TRAFFIC_LIGHTS,
  type BrowserGlyph,
  type BrowserGlyphName,
  type DeviceStyle,
  type DeviceTab as DeviceTabModel,
  type DeviceVariant,
  type HandheldVariant,
} from "@/registry/bases/__base__/lib/device-model"

// A device around anything you want to show: a screenshot, a video, an
// iframe or live components. Safari, Chrome and a Windows 11 window draw
// their toolbars in the interface's surfaces, with the browsers' own glyphs
// (device-model.ts); iPhone, iPad and Android draw their hardware in
// proportions measured from the real devices. The chrome is a picture,
// hidden from screen readers; only what you put on the screen is read.
// Safari and Chrome can hold tabs: a real tab list (WAI-ARIA's tabs
// pattern) over one DevicePanel per tab.
//
// The chrome never changes with what's on the screen, so it renders once:
// its fixed parts are built when the module loads and the toolbars skip
// rendering unless their address, title or tabs change. A screen that
// re-renders every frame, a video's clock or a live demo, costs only itself.

// React's style type with the device's measures, which are CSS variables.
type DeviceCSSProperties = React.CSSProperties & DeviceStyle

const deviceVariants = cva("cn-device @container/device relative isolate", {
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

/** A browser tab: its page's title and address, and an icon for its favicon. */
type DeviceTab = DeviceTabModel<React.ReactNode>

type DeviceTabsState = {
  tabs: readonly DeviceTab[]
  value: string | undefined
  baseId: string
}

// The open tab and the ids that tie each tab to its panel.
const DeviceTabsContext = React.createContext<DeviceTabsState | null>(null)

class DevicePanelOutsideTabsError extends Error {
  constructor() {
    super("DevicePanel must be inside a Device with tabs.")
    this.name = "DevicePanelOutsideTabsError"
  }
}

function getTabId(baseId: string, index: number) {
  return `${baseId}-tab-${index}`
}

function getPanelId(baseId: string, index: number) {
  return `${baseId}-panel-${index}`
}

type DeviceProps = Omit<
  React.ComponentProps<"div">,
  "title" | "defaultValue"
> & {
  variant?: DeviceVariant
  /** The page's address in a browser's toolbar: `acme.com/dashboard`. An open tab's `url` replaces it. */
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
  children,
  ...props
}: DeviceProps) {
  const baseId = React.useId()
  const [uncontrolledValue, setUncontrolledValue] = React.useState(
    defaultValue ?? tabs?.[0]?.value
  )
  const openTab = getOpenTab(tabs ?? [], valueProp ?? uncontrolledValue)
  const openValue = openTab?.value
  // The latest callback, read when a tab opens, so a new function each
  // render doesn't redraw the tabs.
  const onValueChangeRef = React.useRef(onValueChange)
  React.useInsertionEffect(() => {
    onValueChangeRef.current = onValueChange
  })
  const selectTab = React.useCallback((next: string) => {
    setUncontrolledValue(next)
    onValueChangeRef.current?.(next)
  }, [])
  const tabsState = React.useMemo(
    () => (tabs ? { tabs, value: openValue, baseId } : null),
    [tabs, openValue, baseId]
  )
  const hasTabList =
    tabs !== undefined &&
    tabs.length > 0 &&
    (variant === "safari" || variant === "chrome")
  const tabList = React.useMemo(
    () =>
      hasTabList ? (
        <DeviceTabList
          variant={variant}
          tabs={tabs}
          value={openValue}
          baseId={baseId}
          onSelect={selectTab}
        />
      ) : null,
    [hasTabList, variant, tabs, openValue, baseId, selectTab]
  )
  const pageUrl = openTab?.url ?? url
  const deviceStyle = React.useMemo(() => getDeviceStyle(variant), [variant])

  return (
    <div
      data-slot="device"
      data-variant={variant}
      className={cn(deviceVariants({ variant }), className)}
      style={style ? { ...deviceStyle, ...style } : deviceStyle}
      {...props}
    >
      <DeviceTabsContext value={tabsState}>
        {isHandheldVariant(variant) ? (
          <DeviceHandheld
            variant={variant}
            time={time}
            showStatusBar={showStatusBar}
          >
            {children}
          </DeviceHandheld>
        ) : (
          <div
            data-slot="device-body"
            data-variant={variant}
            className="cn-device-body flex h-full flex-col overflow-hidden"
          >
            {variant === "safari" && (
              <SafariToolbar url={pageUrl} tabList={tabList} />
            )}
            {variant === "chrome" && (
              <ChromeToolbar url={pageUrl} title={title} tabList={tabList} />
            )}
            {variant === "windows" && <WindowsTitleBar title={title} />}
            <div
              data-slot="device-screen"
              data-variant={variant}
              className="cn-device-screen relative min-h-0 flex-1 overflow-hidden"
            >
              {children}
            </div>
          </div>
        )}
      </DeviceTabsContext>
    </div>
  )
}

/** One tab's page. Only the open tab's panel renders. */
function DevicePanel({
  value,
  className,
  ...props
}: React.ComponentProps<"div"> & {
  /** The value of the tab that shows it. */
  value: string
}) {
  usePointerFocus()
  const state = React.use(DeviceTabsContext)
  if (!state) throw new DevicePanelOutsideTabsError()
  if (state.value !== value) return null
  const index = state.tabs.findIndex((tab) => tab.value === value)
  return (
    <div
      data-slot="device-panel"
      role="tabpanel"
      id={getPanelId(state.baseId, index)}
      aria-labelledby={getTabId(state.baseId, index)}
      tabIndex={0}
      className={cn("cn-device-panel", className)}
      {...props}
    />
  )
}

// A browser's glyph (device-model.ts), on its 20-unit grid in the text
// colour. The style map sizes it; its lines scale with it.
function Glyph({
  name,
  ...props
}: React.ComponentProps<"svg"> & { name: BrowserGlyphName }) {
  const glyph: BrowserGlyph = BROWSER_GLYPHS[name]
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth={glyph.weight}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      data-glyph={name}
      {...props}
    >
      {glyph.stroke.map((path) => (
        <path key={path} d={path} />
      ))}
      {glyph.fill?.map((path) => (
        <path key={path} d={path} fill="currentColor" stroke="none" />
      ))}
    </svg>
  )
}

// The favicon a page without its own shows.
const DEFAULT_FAVICON = <Glyph name="globe" />

// Tabs as the browser draws them, and as a real tab list: arrow keys, Home
// and End move between them and open them, and only the open one is in the
// tab order. The close mark is part of the picture; pressing anywhere on a
// tab opens it.
const DeviceTabList = React.memo(function DeviceTabList({
  variant,
  tabs,
  value,
  baseId,
  onSelect,
}: {
  variant: "safari" | "chrome"
  tabs: readonly DeviceTab[]
  value: string | undefined
  baseId: string
  onSelect: (value: string) => void
}) {
  function handleKeyDown(event: React.KeyboardEvent<HTMLElement>) {
    const index = Number(event.currentTarget.dataset.index)
    const target = getTabTargetIndex(event.key, index, tabs.length)
    const tab = target === undefined ? undefined : tabs[target]
    if (target === undefined || tab === undefined) return
    event.preventDefault()
    onSelect(tab.value)
    const next = event.currentTarget.parentElement?.children[target]
    if (next instanceof HTMLElement) next.focus()
  }

  function handleClick(event: React.MouseEvent<HTMLElement>) {
    const tab = tabs[Number(event.currentTarget.dataset.index)]
    if (tab && tab.value !== value) onSelect(tab.value)
  }

  return (
    <div
      role="tablist"
      aria-label="Open tabs"
      data-slot="device-tabs"
      data-variant={variant}
      className="cn-device-tabs flex min-w-0"
    >
      {tabs.map((tab, index) => {
        const isOpen = tab.value === value
        return (
          <button
            key={tab.value}
            type="button"
            role="tab"
            id={getTabId(baseId, index)}
            aria-selected={isOpen}
            aria-controls={isOpen ? getPanelId(baseId, index) : undefined}
            tabIndex={isOpen ? 0 : -1}
            data-index={index}
            data-slot="device-tab"
            data-variant={variant}
            data-active={isOpen ? "" : undefined}
            className="cn-device-tab relative flex min-w-0 items-center"
            onClick={handleClick}
            onKeyDown={handleKeyDown}
          >
            {variant === "safari" ? SAFARI_TAB_CLOSE : null}
            <span
              data-slot="device-tab-icon"
              aria-hidden
              className="cn-device-tab-icon flex shrink-0 items-center justify-center"
            >
              {tab.icon ?? DEFAULT_FAVICON}
            </span>
            <span
              data-slot="device-tab-title"
              className="cn-device-tab-title min-w-0"
            >
              {tab.title}
            </span>
            {variant === "chrome" ? CHROME_TAB_CLOSE : null}
          </button>
        )
      })}
    </div>
  )
})

const SAFARI_TAB_CLOSE = (
  <Glyph name="safariClose" data-slot="device-tab-close" />
)
const CHROME_TAB_CLOSE = (
  <Glyph name="chromeClose" data-slot="device-tab-close" />
)

function DeviceHandheld({
  variant,
  time,
  showStatusBar,
  children,
}: {
  variant: HandheldVariant
  time: string
  showStatusBar: boolean
  children: React.ReactNode
}) {
  const { buttons, camera } = getHandheldSpec(variant)
  return (
    <div
      data-slot="device-body"
      data-variant={variant}
      className="cn-device-body relative size-full"
    >
      {buttons.map((button, index) => {
        const style: DeviceCSSProperties = getButtonStyle(button)
        return (
          <span
            key={index}
            data-slot="device-button"
            data-side={button.side}
            aria-hidden
            className="cn-device-button absolute"
            style={style}
          />
        )
      })}
      <div
        data-slot="device-screen"
        data-variant={variant}
        className="cn-device-screen relative isolate size-full overflow-hidden"
      >
        {children}
        {showStatusBar && (
          <div
            data-slot="device-status-bar"
            data-variant={variant}
            aria-hidden
            className="cn-device-status-bar pointer-events-none absolute inset-x-0 top-0 z-10 flex items-center"
          >
            <span
              data-slot="device-status-time"
              className="cn-device-status-time"
            >
              {time}
            </span>
            <span
              data-slot="device-status-icons"
              className="cn-device-status-icons flex items-center"
            >
              {variant === "android"
                ? ANDROID_STATUS_ICONS
                : APPLE_STATUS_ICONS}
            </span>
          </div>
        )}
        <span
          data-slot="device-home-indicator"
          aria-hidden
          className="cn-device-home-indicator pointer-events-none absolute z-10"
        />
      </div>
      <span
        data-slot="device-camera"
        data-shape={camera.shape}
        aria-hidden
        className="cn-device-camera pointer-events-none absolute z-20"
      />
    </div>
  )
}

type BatteryRect = {
  x: number
  y: number
  width: number
  height: number
  radius: number
}

// The shell and cap are a faint step of the text colour, the charge solid.
function BatteryGlyph({
  glyph,
}: {
  glyph: {
    viewBox: string
    shell: BatteryRect
    level: BatteryRect
    cap: BatteryRect
  }
}) {
  const { shell, level, cap } = glyph
  return (
    <svg viewBox={glyph.viewBox} data-glyph="battery" fill="currentColor">
      <rect
        x={shell.x}
        y={shell.y}
        width={shell.width}
        height={shell.height}
        rx={shell.radius}
        fill="none"
        stroke="currentColor"
        strokeOpacity={0.4}
      />
      <rect
        x={level.x}
        y={level.y}
        width={level.width}
        height={level.height}
        rx={level.radius}
      />
      <rect
        x={cap.x}
        y={cap.y}
        width={cap.width}
        height={cap.height}
        rx={cap.radius}
        opacity={0.4}
      />
    </svg>
  )
}

const APPLE_STATUS_ICONS = (
  <>
    <svg
      viewBox={DEVICE_GLYPHS.appleSignal.viewBox}
      data-glyph="signal"
      fill="currentColor"
    >
      {DEVICE_GLYPHS.appleSignal.bars.map((bar) => (
        <rect key={bar.x} {...bar} rx={1} />
      ))}
    </svg>
    <svg
      viewBox={DEVICE_GLYPHS.appleWifi.viewBox}
      data-glyph="wifi"
      fill="currentColor"
    >
      {DEVICE_GLYPHS.appleWifi.paths.map((path) => (
        <path key={path} d={path} />
      ))}
    </svg>
    <BatteryGlyph glyph={DEVICE_GLYPHS.appleBattery} />
  </>
)

const ANDROID_STATUS_ICONS = (
  <>
    <svg
      viewBox={DEVICE_GLYPHS.androidWifi.viewBox}
      data-glyph="wifi"
      fill="currentColor"
    >
      <path d={DEVICE_GLYPHS.androidWifi.path} />
    </svg>
    <svg
      viewBox={DEVICE_GLYPHS.androidSignal.viewBox}
      data-glyph="signal"
      fill="currentColor"
    >
      <path d={DEVICE_GLYPHS.androidSignal.path} />
    </svg>
    <BatteryGlyph glyph={DEVICE_GLYPHS.androidBattery} />
  </>
)

// macOS's window controls: close, minimise, zoom, drawn as one picture so
// the discs and their rims stay round and crisp at any window size.
const MAC_LIGHTS_WIDTH =
  TRAFFIC_LIGHTS.length * (TRAFFIC_LIGHT_SIZE + TRAFFIC_LIGHT_GAP) -
  TRAFFIC_LIGHT_GAP
const MAC_LIGHTS = (
  <span
    data-slot="device-traffic-lights"
    className="cn-device-traffic-lights flex shrink-0 items-center"
  >
    <svg
      viewBox={`0 0 ${MAC_LIGHTS_WIDTH} ${TRAFFIC_LIGHT_SIZE}`}
      aria-hidden
      focusable="false"
    >
      {TRAFFIC_LIGHTS.map((light, index) => (
        <g
          key={light.name}
          data-light={light.name}
          transform={`translate(${index * (TRAFFIC_LIGHT_SIZE + TRAFFIC_LIGHT_GAP)} 0)`}
        >
          <circle
            cx={TRAFFIC_LIGHT_SIZE / 2}
            cy={TRAFFIC_LIGHT_SIZE / 2}
            r={(TRAFFIC_LIGHT_SIZE - TRAFFIC_LIGHT_RIM) / 2}
            fill={light.fill}
            stroke={light.rim}
            strokeWidth={TRAFFIC_LIGHT_RIM}
          />
          <path
            data-mark
            d={"stroke" in light ? light.stroke : light.shape}
            fill={"shape" in light ? light.ink : "none"}
            stroke={"stroke" in light ? light.ink : "none"}
            strokeWidth={1.1}
            strokeLinecap="round"
          />
        </g>
      ))}
    </svg>
  </span>
)

function DeviceAddress({
  variant,
  url,
  placeholder,
  leading,
  trailing,
}: {
  variant: "safari" | "chrome"
  url: string | undefined
  placeholder: string
  leading: React.ReactNode
  trailing: React.ReactNode
}) {
  const address = getDeviceAddress(url)
  return (
    <span
      data-slot="device-address"
      data-variant={variant}
      className="cn-device-address flex min-w-0 items-center"
    >
      {leading}
      <span
        data-slot="device-address-text"
        className="cn-device-address-text min-w-0 flex-1 truncate"
      >
        {address ? (
          <>
            <span
              data-slot="device-address-host"
              className="cn-device-address-host"
            >
              {address.host}
            </span>
            {address.path}
          </>
        ) : (
          placeholder
        )}
      </span>
      {trailing}
    </span>
  )
}

// Safari on macOS 15: the window controls, the sidebar and history buttons,
// the address field in the middle, then share, new tab and the tab overview.
const SAFARI_START = (
  <span
    data-slot="device-toolbar-start"
    className="cn-device-toolbar-start flex min-w-0 items-center"
  >
    {MAC_LIGHTS}
    <span
      data-slot="device-toolbar-actions"
      className="cn-device-toolbar-actions items-center"
    >
      <Glyph name="safariSidebar" />
      <span
        data-slot="device-toolbar-history"
        className="cn-device-toolbar-history flex items-center"
      >
        <Glyph name="safariBack" />
        <Glyph name="safariForward" />
      </span>
    </span>
  </span>
)

const SAFARI_END = (
  <span
    data-slot="device-toolbar-actions"
    className="cn-device-toolbar-actions items-center justify-self-end"
  >
    <Glyph name="safariShare" />
    <Glyph name="safariNewTab" />
    <Glyph name="safariTabOverview" />
  </span>
)

const SAFARI_ADDRESS_LEADING = (
  <Glyph name="safariLock" data-slot="device-address-icon" />
)
const SAFARI_ADDRESS_TRAILING = (
  <Glyph name="safariReload" data-slot="device-address-icon" />
)

// With tabs, Safari's tab bar sits under the toolbar.
const SafariToolbar = React.memo(function SafariToolbar({
  url,
  tabList,
}: {
  url: string | undefined
  tabList: React.ReactNode
}) {
  return (
    <div className="flex shrink-0 flex-col">
      <div
        data-slot="device-toolbar"
        data-variant="safari"
        aria-hidden
        className="cn-device-toolbar grid shrink-0 items-center"
      >
        {SAFARI_START}
        <DeviceAddress
          variant="safari"
          url={url}
          placeholder="Search or enter website name"
          leading={SAFARI_ADDRESS_LEADING}
          trailing={SAFARI_ADDRESS_TRAILING}
        />
        {SAFARI_END}
      </div>
      {tabList ? (
        <div
          data-slot="device-tab-bar"
          className="cn-device-tab-bar flex shrink-0 items-stretch"
        >
          {tabList}
        </div>
      ) : null}
    </div>
  )
})

// Chrome on macOS: the window controls and the tabs in the tab strip, then
// history, the omnibox, the profile and the menu.
const CHROME_TAB_NEW = (
  <span
    data-slot="device-tab-new"
    aria-hidden
    className="cn-device-tab-new items-center"
  >
    <Glyph name="chromeNewTab" />
  </span>
)

const CHROME_HISTORY = (
  <span
    data-slot="device-toolbar-actions"
    className="cn-device-toolbar-actions items-center"
  >
    <Glyph name="chromeBack" />
    <Glyph name="chromeForward" />
    <Glyph name="chromeReload" />
  </span>
)

const CHROME_END = (
  <span
    data-slot="device-toolbar-actions"
    className="cn-device-toolbar-actions items-center"
  >
    <span data-slot="device-profile" className="cn-device-profile" />
    <Glyph name="chromeMenu" />
  </span>
)

const CHROME_ADDRESS_LEADING = (
  <Glyph name="chromeTune" data-slot="device-address-icon" />
)
const CHROME_ADDRESS_TRAILING = (
  <Glyph name="chromeStar" data-slot="device-address-icon" />
)

const ChromeToolbar = React.memo(function ChromeToolbar({
  url,
  title,
  tabList,
}: {
  url: string | undefined
  title: string | undefined
  tabList: React.ReactNode
}) {
  const tabTitle = title?.trim() || getDeviceAddress(url)?.host || "New Tab"
  return (
    <div className="flex shrink-0 flex-col">
      <div
        data-slot="device-tab-strip"
        className="cn-device-tab-strip flex items-end"
      >
        <span aria-hidden className="flex self-center">
          {MAC_LIGHTS}
        </span>
        {tabList ?? (
          <span
            data-slot="device-tab"
            data-variant="chrome"
            data-active=""
            aria-hidden
            className="cn-device-tab relative flex min-w-0 items-center"
          >
            <span
              data-slot="device-tab-icon"
              className="cn-device-tab-icon flex shrink-0 items-center justify-center"
            >
              {DEFAULT_FAVICON}
            </span>
            <span
              data-slot="device-tab-title"
              className="cn-device-tab-title min-w-0"
            >
              {tabTitle}
            </span>
            {CHROME_TAB_CLOSE}
          </span>
        )}
        {CHROME_TAB_NEW}
      </div>
      <div
        data-slot="device-toolbar"
        data-variant="chrome"
        aria-hidden
        className="cn-device-toolbar flex items-center"
      >
        {CHROME_HISTORY}
        <DeviceAddress
          variant="chrome"
          url={url}
          placeholder="Search Google or type a URL"
          leading={CHROME_ADDRESS_LEADING}
          trailing={CHROME_ADDRESS_TRAILING}
        />
        {CHROME_END}
      </div>
    </div>
  )
})

// A Windows 11 window: the app's icon and title, then minimise, maximise and
// close, drawn as Windows draws them, in hairlines.
const WINDOWS_CONTROLS = (
  <span
    data-slot="device-window-controls"
    className="cn-device-window-controls flex h-full items-stretch"
  >
    {[
      DEVICE_GLYPHS.windowsMinimize,
      DEVICE_GLYPHS.windowsMaximize,
      DEVICE_GLYPHS.windowsClose,
    ].map((glyph) => (
      <span key={glyph.path} className="flex items-center justify-center">
        <svg
          viewBox={glyph.viewBox}
          fill="none"
          stroke="currentColor"
          data-glyph="caption"
        >
          <path d={glyph.path} />
        </svg>
      </span>
    ))}
  </span>
)

const WINDOWS_APP_ICON = <Glyph name="windowsApp" />

const WindowsTitleBar = React.memo(function WindowsTitleBar({
  title,
}: {
  title: string | undefined
}) {
  return (
    <div
      data-slot="device-title-bar"
      aria-hidden
      className="cn-device-title-bar flex shrink-0 items-center"
    >
      {WINDOWS_APP_ICON}
      <span className="min-w-0 flex-1 truncate">{title}</span>
      {WINDOWS_CONTROLS}
    </div>
  )
})

export { Device, DevicePanel, deviceVariants }
export type { DeviceProps, DeviceTab }
