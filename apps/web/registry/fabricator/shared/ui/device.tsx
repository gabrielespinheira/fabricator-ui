"use client"

import * as React from "react"
import { cva } from "class-variance-authority"
import { cn } from "cn"

import { usePointerFocus } from "@/registry/bases/__base__/hooks/use-pointer-focus"
import {
  DEVICE_GLYPHS,
  getButtonStyle,
  getDeviceAddress,
  getDeviceStyle,
  getHandheldSpec,
  getOpenTab,
  getTabTargetIndex,
  isHandheldVariant,
  type DeviceStyle,
  type DeviceTab as DeviceTabModel,
  type DeviceVariant,
  type HandheldVariant,
} from "@/registry/bases/__base__/lib/device-model"
import { IconPlaceholder } from "@/app/(create)/components/icon-placeholder"

// A device around anything you want to show: a screenshot, a video, an
// iframe or live components. Safari, Chrome and a Windows 11 window draw
// their toolbars in the interface's surfaces; iPhone, iPad and Android draw
// their hardware in proportions measured from the real devices
// (device-model.ts). The chrome is a picture, hidden from screen readers;
// only what you put on the screen is read. Safari and Chrome can hold tabs:
// a real tab list (WAI-ARIA's tabs pattern) over one DevicePanel per tab.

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
  const selectTab = React.useCallback(
    (next: string) => {
      setUncontrolledValue(next)
      onValueChange?.(next)
    },
    [onValueChange]
  )
  const tabsState = React.useMemo(
    () => (tabs ? { tabs, value: openTab?.value, baseId } : null),
    [tabs, openTab?.value, baseId]
  )
  const pageUrl = openTab?.url ?? url
  const tabList =
    tabs &&
    tabs.length > 0 &&
    (variant === "safari" || variant === "chrome") ? (
      <DeviceTabList
        variant={variant}
        tabs={tabs}
        value={openTab?.value}
        baseId={baseId}
        onSelect={selectTab}
      />
    ) : null

  return (
    <div
      data-slot="device"
      data-variant={variant}
      className={cn(deviceVariants({ variant }), className)}
      style={{ ...getDeviceStyle(variant), ...style }}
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

// Tabs as the browser draws them, and as a real tab list: arrow keys, Home
// and End move between them and open them, and only the open one is in the
// tab order.
function DeviceTabList({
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
  const tabRefs = React.useRef<(HTMLButtonElement | null)[]>([])

  function handleKeyDown(
    event: React.KeyboardEvent<HTMLButtonElement>,
    index: number
  ) {
    const target = getTabTargetIndex(event.key, index, tabs.length)
    const tab = target === undefined ? undefined : tabs[target]
    if (target === undefined || tab === undefined) return
    event.preventDefault()
    onSelect(tab.value)
    tabRefs.current[target]?.focus()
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
            ref={(element) => {
              tabRefs.current[index] = element
            }}
            type="button"
            role="tab"
            id={getTabId(baseId, index)}
            aria-selected={isOpen}
            aria-controls={isOpen ? getPanelId(baseId, index) : undefined}
            tabIndex={isOpen ? 0 : -1}
            data-slot="device-tab"
            data-variant={variant}
            data-active={isOpen ? "" : undefined}
            className="cn-device-tab relative flex min-w-0 items-center"
            onClick={() => onSelect(tab.value)}
            onKeyDown={(event) => handleKeyDown(event, index)}
          >
            <span
              data-slot="device-tab-icon"
              aria-hidden
              className="cn-device-tab-icon flex shrink-0 items-center justify-center"
            >
              {tab.icon ?? <TabIcon />}
            </span>
            <span className="min-w-0 truncate">{tab.title}</span>
            {variant === "chrome" && (
              <IconPlaceholder
                lucide="XIcon"
                tabler="IconX"
                hugeicons="Cancel01Icon"
                phosphor="XIcon"
                remixicon="RiCloseLine"
                aria-hidden
              />
            )}
          </button>
        )
      })}
    </div>
  )
}

function TabIcon() {
  return (
    <IconPlaceholder
      lucide="GlobeIcon"
      tabler="IconWorld"
      hugeicons="GlobeIcon"
      phosphor="GlobeIcon"
      remixicon="RiGlobalLine"
    />
  )
}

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
              {variant === "android" ? (
                <AndroidStatusIcons />
              ) : (
                <AppleStatusIcons />
              )}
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

function AppleStatusIcons() {
  const { appleSignal, appleWifi, appleBattery } = DEVICE_GLYPHS
  return (
    <>
      <svg
        viewBox={appleSignal.viewBox}
        data-glyph="signal"
        fill="currentColor"
      >
        {appleSignal.bars.map((bar) => (
          <rect key={bar.x} {...bar} rx={1} />
        ))}
      </svg>
      <svg viewBox={appleWifi.viewBox} data-glyph="wifi" fill="currentColor">
        {appleWifi.paths.map((path) => (
          <path key={path} d={path} />
        ))}
      </svg>
      <BatteryGlyph glyph={appleBattery} />
    </>
  )
}

function AndroidStatusIcons() {
  const { androidSignal, androidWifi, androidBattery } = DEVICE_GLYPHS
  return (
    <>
      <svg viewBox={androidWifi.viewBox} data-glyph="wifi" fill="currentColor">
        <path d={androidWifi.path} />
      </svg>
      <svg
        viewBox={androidSignal.viewBox}
        data-glyph="signal"
        fill="currentColor"
      >
        <path d={androidSignal.path} />
      </svg>
      <BatteryGlyph glyph={androidBattery} />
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

// macOS's window controls: close, minimise, zoom.
function TrafficLights() {
  return (
    <span
      data-slot="device-traffic-lights"
      className="cn-device-traffic-lights flex shrink-0 items-center"
    >
      <span />
      <span />
      <span />
    </span>
  )
}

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

// Safari on macOS: the window controls, the sidebar and history buttons,
// the address field in the middle, then share, new tab and the tab overview.
// With tabs, Safari's tab bar sits under it.
function SafariToolbar({
  url,
  tabList,
}: {
  url: string | undefined
  tabList: React.ReactNode
}) {
  const toolbar = (
    <div
      data-slot="device-toolbar"
      data-variant="safari"
      aria-hidden
      className="cn-device-toolbar grid shrink-0 items-center"
    >
      <span
        data-slot="device-toolbar-start"
        className="cn-device-toolbar-start flex min-w-0 items-center"
      >
        <TrafficLights />
        <span
          data-slot="device-toolbar-actions"
          className="cn-device-toolbar-actions items-center"
        >
          <IconPlaceholder
            lucide="PanelLeftIcon"
            tabler="IconLayoutSidebar"
            hugeicons="LayoutLeftIcon"
            phosphor="SidebarIcon"
            remixicon="RiSideBarLine"
          />
          <IconPlaceholder
            lucide="ChevronLeftIcon"
            tabler="IconChevronLeft"
            hugeicons="ArrowLeft01Icon"
            phosphor="CaretLeftIcon"
            remixicon="RiArrowLeftSLine"
          />
          <IconPlaceholder
            lucide="ChevronRightIcon"
            tabler="IconChevronRight"
            hugeicons="ArrowRight01Icon"
            phosphor="CaretRightIcon"
            remixicon="RiArrowRightSLine"
          />
        </span>
      </span>
      <DeviceAddress
        variant="safari"
        url={url}
        placeholder="Search or enter website name"
        leading={
          <IconPlaceholder
            lucide="LockIcon"
            tabler="IconLock"
            hugeicons="SquareLock02Icon"
            phosphor="LockIcon"
            remixicon="RiLockLine"
            data-slot="device-address-icon"
          />
        }
        trailing={
          <IconPlaceholder
            lucide="RotateCwIcon"
            tabler="IconRotateClockwise2"
            hugeicons="Rotate01Icon"
            phosphor="ArrowClockwiseIcon"
            remixicon="RiRefreshLine"
            data-slot="device-address-icon"
          />
        }
      />
      <span
        data-slot="device-toolbar-actions"
        className="cn-device-toolbar-actions items-center justify-self-end"
      >
        <IconPlaceholder
          lucide="ShareIcon"
          tabler="IconShare2"
          hugeicons="Share03Icon"
          phosphor="ShareIcon"
          remixicon="RiShareLine"
        />
        <IconPlaceholder
          lucide="PlusIcon"
          tabler="IconPlus"
          hugeicons="PlusSignIcon"
          phosphor="PlusIcon"
          remixicon="RiAddLine"
        />
        <IconPlaceholder
          lucide="CopyIcon"
          tabler="IconCopy"
          hugeicons="Copy01Icon"
          phosphor="CopyIcon"
          remixicon="RiFileCopyLine"
        />
      </span>
    </div>
  )
  if (!tabList) return toolbar
  return (
    <div className="flex shrink-0 flex-col">
      {toolbar}
      <div
        data-slot="device-tab-bar"
        className="cn-device-tab-bar flex shrink-0 items-center"
      >
        {tabList}
      </div>
    </div>
  )
}

// Chrome on macOS: the window controls and the open tab in the tab strip,
// then history, the omnibox, the profile and the menu.
function ChromeToolbar({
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
          <TrafficLights />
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
              <TabIcon />
            </span>
            <span className="min-w-0 truncate">{tabTitle}</span>
            <IconPlaceholder
              lucide="XIcon"
              tabler="IconX"
              hugeicons="Cancel01Icon"
              phosphor="XIcon"
              remixicon="RiCloseLine"
            />
          </span>
        )}
        <span
          data-slot="device-tab-new"
          aria-hidden
          className="cn-device-tab-new items-center"
        >
          <IconPlaceholder
            lucide="PlusIcon"
            tabler="IconPlus"
            hugeicons="PlusSignIcon"
            phosphor="PlusIcon"
            remixicon="RiAddLine"
          />
        </span>
      </div>
      <div
        data-slot="device-toolbar"
        data-variant="chrome"
        aria-hidden
        className="cn-device-toolbar flex items-center"
      >
        <span
          data-slot="device-toolbar-actions"
          className="cn-device-toolbar-actions items-center"
        >
          <IconPlaceholder
            lucide="ArrowLeftIcon"
            tabler="IconArrowLeft"
            hugeicons="ArrowLeft02Icon"
            phosphor="ArrowLeftIcon"
            remixicon="RiArrowLeftLine"
          />
          <IconPlaceholder
            lucide="ArrowRightIcon"
            tabler="IconArrowRight"
            hugeicons="ArrowRight02Icon"
            phosphor="ArrowRightIcon"
            remixicon="RiArrowRightLine"
          />
          <IconPlaceholder
            lucide="RotateCwIcon"
            tabler="IconRotateClockwise2"
            hugeicons="Rotate01Icon"
            phosphor="ArrowClockwiseIcon"
            remixicon="RiRefreshLine"
          />
        </span>
        <DeviceAddress
          variant="chrome"
          url={url}
          placeholder="Search Google or type a URL"
          leading={
            <IconPlaceholder
              lucide="SlidersHorizontalIcon"
              tabler="IconAdjustmentsHorizontal"
              hugeicons="SlidersHorizontalIcon"
              phosphor="SlidersHorizontalIcon"
              remixicon="RiEqualizerLine"
              data-slot="device-address-icon"
            />
          }
          trailing={
            <IconPlaceholder
              lucide="StarIcon"
              tabler="IconStar"
              hugeicons="StarIcon"
              phosphor="StarIcon"
              remixicon="RiStarLine"
              data-slot="device-address-icon"
            />
          }
        />
        <span
          data-slot="device-toolbar-actions"
          className="cn-device-toolbar-actions items-center"
        >
          <span data-slot="device-profile" className="cn-device-profile" />
          <IconPlaceholder
            lucide="EllipsisVerticalIcon"
            tabler="IconDotsVertical"
            hugeicons="MoreVerticalCircle01Icon"
            phosphor="DotsThreeVerticalIcon"
            remixicon="RiMore2Line"
          />
        </span>
      </div>
    </div>
  )
}

// A Windows 11 window: the app's icon and title, then minimise, maximise and
// close, drawn as Windows draws them, in hairlines.
function WindowsTitleBar({ title }: { title: string | undefined }) {
  const { windowsMinimize, windowsMaximize, windowsClose } = DEVICE_GLYPHS
  return (
    <div
      data-slot="device-title-bar"
      aria-hidden
      className="cn-device-title-bar flex shrink-0 items-center"
    >
      <IconPlaceholder
        lucide="AppWindowIcon"
        tabler="IconAppWindow"
        hugeicons="CursorInWindowIcon"
        phosphor="AppWindowIcon"
        remixicon="RiWindowLine"
      />
      <span className="min-w-0 flex-1 truncate">{title}</span>
      <span
        data-slot="device-window-controls"
        className="cn-device-window-controls flex h-full items-stretch"
      >
        {[windowsMinimize, windowsMaximize, windowsClose].map((glyph) => (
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
    </div>
  )
}

export { Device, DevicePanel, deviceVariants }
export type { DeviceProps, DeviceTab }
