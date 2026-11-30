"use client"

import * as React from "react"
import {
  AppWindowIcon,
  GripVerticalIcon,
  MonitorIcon,
  Settings2Icon,
  SmartphoneIcon,
  TabletIcon,
} from "@fabricator-ui/icons"
import { motion, useDragControls, useMotionValue } from "motion/react"

import { useMediaQuery } from "@/hooks/use-media-query"
import { Button } from "@/styles/base-fabricator/ui/button"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/styles/base-fabricator/ui/select"
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/styles/base-fabricator/ui/tabs"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/styles/base-fabricator/ui/tooltip"

import {
  getPreviewDevice,
  isPreviewDeviceId,
  PREVIEW_DEVICES,
  type PreviewDevice,
  type PreviewDeviceId,
} from "../_lib/look"
import { DevicePreview } from "./device-preview"
import { LookPanel } from "./look-panel"

const DEVICE_ICONS: Record<PreviewDevice["variant"], React.ComponentType> = {
  safari: MonitorIcon,
  chrome: AppWindowIcon,
  windows: AppWindowIcon,
  ipad: TabletIcon,
  iphone: SmartphoneIcon,
  android: SmartphoneIcon,
}

// Screens built on the App Shell, so each device shows its own layout.
const SCREENS = [
  { value: "finance-01", label: "Dashboard" },
  { value: "mail-01", label: "Mail" },
  { value: "messenger-01", label: "Messenger" },
  { value: "assistant-01", label: "AI assistant" },
  { value: "calendar-app-01", label: "Calendar" },
  { value: "board-01", label: "Project board" },
]

const WIDE = "(min-width: 1024px)"
const KEY_STEP = 24

// The look panel floats over the stage on wide screens: drag it by its
// handle (or move it with the arrow keys), close it to a bubble, open it
// again. On narrow screens it sits under the device.
function LookWindow({
  stageRef,
}: {
  stageRef: React.RefObject<HTMLDivElement | null>
}) {
  const [isOpen, setIsOpen] = React.useState(true)
  const isWide = useMediaQuery(WIDE)
  const controls = useDragControls()
  const x = useMotionValue(0)
  const y = useMotionValue(0)
  const windowRef = React.useRef<HTMLDivElement>(null)
  const bubbleRef = React.useRef<HTMLButtonElement>(null)
  const closeFocus = React.useRef(false)

  // Narrow screens lay the panel out in the flow, where an offset would only
  // push it off the page.
  React.useEffect(() => {
    if (isWide) return
    x.set(0)
    y.set(0)
  }, [isWide, x, y])

  React.useEffect(() => {
    if (!isOpen && closeFocus.current) bubbleRef.current?.focus()
  }, [isOpen])

  function moveBy(dx: number, dy: number) {
    const stage = stageRef.current?.getBoundingClientRect()
    const panel = windowRef.current?.getBoundingClientRect()
    if (!stage || !panel) return
    const nextX = x.get() + dx
    const nextY = y.get() + dy
    const left = panel.left - x.get()
    const top = panel.top - y.get()
    x.set(
      Math.min(
        Math.max(nextX, stage.left - left),
        stage.right - left - panel.width
      )
    )
    y.set(
      Math.min(
        Math.max(nextY, stage.top - top),
        stage.bottom - top - panel.height
      )
    )
  }

  function handleKeyDown(event: React.KeyboardEvent) {
    const moves: Record<string, [number, number]> = {
      ArrowLeft: [-KEY_STEP, 0],
      ArrowRight: [KEY_STEP, 0],
      ArrowUp: [0, -KEY_STEP],
      ArrowDown: [0, KEY_STEP],
    }
    const move = moves[event.key]
    if (!move) return
    event.preventDefault()
    moveBy(...move)
  }

  const handle = (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="Move the look settings with the arrow keys"
            className="hidden cursor-grab touch-none active:cursor-grabbing lg:inline-flex"
            onPointerDown={(event) => controls.start(event)}
            onKeyDown={handleKeyDown}
          />
        }
      >
        <GripVerticalIcon />
      </TooltipTrigger>
      <TooltipContent>Drag to move</TooltipContent>
    </Tooltip>
  )

  return (
    <motion.div
      ref={windowRef}
      drag={isWide}
      dragControls={controls}
      dragListener={false}
      dragMomentum={false}
      dragElastic={0}
      dragConstraints={stageRef}
      style={{ x, y }}
      className="relative z-20 mx-auto mt-6 w-full max-w-[20rem] lg:absolute lg:top-24 lg:left-6 lg:mx-0 lg:mt-0 lg:w-[19rem]"
    >
      {isOpen ? (
        <LookPanel
          handle={handle}
          onClose={() => {
            closeFocus.current = true
            setIsOpen(false)
          }}
        />
      ) : (
        <Tooltip>
          <TooltipTrigger
            render={
              <Button
                ref={bubbleRef}
                size="icon-lg"
                aria-label="Open the look settings"
                className="size-12 rounded-full shadow-surface-5"
                onClick={() => setIsOpen(true)}
              />
            }
          >
            <Settings2Icon />
          </TooltipTrigger>
          <TooltipContent>Your look</TooltipContent>
        </Tooltip>
      )}
    </motion.div>
  )
}

// The hero's showcase: one screen of a real block on the device you pick,
// across the page's whole width, and the look panel floating over it.
export function ThemeStudio() {
  const [deviceId, setDeviceId] = React.useState<PreviewDeviceId>("mac")
  const [screen, setScreen] = React.useState(SCREENS[0].value)
  const stageRef = React.useRef<HTMLDivElement>(null)
  const device = getPreviewDevice(deviceId)

  // A phone opens on the phone: a desktop scaled to its width is unreadable.
  React.useEffect(() => {
    if (!window.matchMedia(WIDE).matches) setDeviceId("iphone")
  }, [])
  const screenEntry = SCREENS.find(({ value }) => value === screen)
  if (!screenEntry) throw new Error(`Unknown screen: ${screen}`)

  return (
    <div
      ref={stageRef}
      className="relative rounded-[36px] bg-foreground/[0.035] px-3 py-6 sm:px-6 lg:px-8 lg:py-8"
    >
      <Tabs
        value={deviceId}
        onValueChange={(value) => {
          if (isPreviewDeviceId(value)) setDeviceId(value)
        }}
        className="flex flex-col items-center gap-6 lg:gap-8"
      >
        <div className="flex max-w-full flex-wrap items-center justify-center gap-3">
          <div className="scrollbar-hide max-w-full overflow-x-auto">
            <TabsList aria-label="Preview device">
              {PREVIEW_DEVICES.map(({ id, label, variant }) => {
                const Icon = DEVICE_ICONS[variant]
                return (
                  <TabsTrigger key={id} value={id}>
                    <Icon />
                    {label}
                  </TabsTrigger>
                )
              })}
            </TabsList>
          </div>
          <Select
            items={SCREENS}
            value={screen}
            onValueChange={(next) => {
              if (typeof next === "string") setScreen(next)
            }}
          >
            <SelectTrigger aria-label="Screen" className="min-w-36">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                {SCREENS.map(({ value, label }) => (
                  <SelectItem key={value} value={value}>
                    {label}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        </div>
        <TabsContent value={deviceId} className="w-full">
          <DevicePreview
            device={device}
            blockName={screen}
            blockLabel={screenEntry.label}
          />
        </TabsContent>
      </Tabs>
      <LookWindow stageRef={stageRef} />
    </div>
  )
}
