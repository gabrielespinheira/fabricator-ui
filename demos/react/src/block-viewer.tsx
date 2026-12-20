import { useCallback, useEffect, useRef, useState } from "react"
import {
  ChevronLeftIcon,
  LayoutTemplateIcon,
  MoonIcon,
  RotateCcwIcon,
  SunIcon,
} from "@fabricator-ui/icons"
import { useTheme } from "next-themes"

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/styles/base-fabricator/ui/dropdown-menu"

import {
  BUBBLE_MARGIN,
  BUBBLE_SIZE,
  placeBubbleInViewport,
  snapBubbleSpot,
  type BubbleSpot,
} from "./bubble-model"
import { writeExplorerRoute, writePreview } from "./explorer-model"

const DRAG_THRESHOLD = 6

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value))
}

function readViewport() {
  if (typeof window === "undefined") return { width: 390, height: 844 }
  return {
    width: window.innerWidth,
    height: Math.round(window.visualViewport?.height ?? window.innerHeight),
  }
}

function BlockBubble({
  title,
  onBack,
  onRestart,
}: {
  title: string
  onBack: () => void
  onRestart: () => void
}) {
  const { resolvedTheme, setTheme } = useTheme()
  const isDark = resolvedTheme === "dark"
  const [menuOpen, setMenuOpen] = useState(false)
  const [isDragging, setIsDragging] = useState(false)
  const spotRef = useRef<BubbleSpot>({ side: "right", ratio: 0.78 })
  const [position, setPosition] = useState(() =>
    placeBubbleInViewport(spotRef.current, readViewport())
  )
  const dragRef = useRef<{
    pointerId: number
    startX: number
    startY: number
    originX: number
    originY: number
    moved: boolean
  } | null>(null)
  const suppressClickRef = useRef(false)

  const syncPosition = useCallback(() => {
    setPosition(placeBubbleInViewport(spotRef.current, readViewport()))
  }, [])

  useEffect(() => {
    window.addEventListener("resize", syncPosition)
    window.visualViewport?.addEventListener("resize", syncPosition)
    return () => {
      window.removeEventListener("resize", syncPosition)
      window.visualViewport?.removeEventListener("resize", syncPosition)
    }
  }, [syncPosition])

  return (
    <div
      className="fixed z-50"
      style={{
        left: position.x,
        top: position.y,
        transition: isDragging
          ? "none"
          : "left 240ms cubic-bezier(0.22, 1, 0.36, 1), top 240ms cubic-bezier(0.22, 1, 0.36, 1), opacity 160ms ease",
        opacity: isDragging || menuOpen ? 1 : 0.65,
      }}
    >
      <DropdownMenu open={menuOpen} onOpenChange={setMenuOpen}>
        <DropdownMenuTrigger
          render={
            <button
              type="button"
              aria-label="Block menu"
              className="flex size-11 touch-none items-center justify-center rounded-full bg-surface-5 text-foreground shadow-surface-5 ring-1 ring-border/40 select-none hover:opacity-100 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
              onPointerDown={(event) => {
                if (event.button !== 0 && event.pointerType === "mouse") return
                event.currentTarget.setPointerCapture(event.pointerId)
                dragRef.current = {
                  pointerId: event.pointerId,
                  startX: event.clientX,
                  startY: event.clientY,
                  originX: position.x,
                  originY: position.y,
                  moved: false,
                }
              }}
              onPointerMove={(event) => {
                const drag = dragRef.current
                if (!drag || drag.pointerId !== event.pointerId) return
                const dx = event.clientX - drag.startX
                const dy = event.clientY - drag.startY
                if (!drag.moved && Math.hypot(dx, dy) >= DRAG_THRESHOLD) {
                  drag.moved = true
                  setIsDragging(true)
                  setMenuOpen(false)
                }
                if (drag.moved) {
                  const viewport = readViewport()
                  setPosition({
                    x: clamp(
                      drag.originX + dx,
                      BUBBLE_MARGIN,
                      viewport.width - BUBBLE_SIZE - BUBBLE_MARGIN
                    ),
                    y: clamp(
                      drag.originY + dy,
                      BUBBLE_MARGIN,
                      viewport.height - BUBBLE_SIZE - BUBBLE_MARGIN
                    ),
                  })
                }
              }}
              onPointerUp={(event) => {
                const drag = dragRef.current
                if (!drag || drag.pointerId !== event.pointerId) return
                dragRef.current = null
                if (event.currentTarget.hasPointerCapture(event.pointerId)) {
                  event.currentTarget.releasePointerCapture(event.pointerId)
                }
                if (drag.moved) {
                  suppressClickRef.current = true
                  const viewport = readViewport()
                  const nextSpot = snapBubbleSpot(position, viewport)
                  spotRef.current = nextSpot
                  setPosition(placeBubbleInViewport(nextSpot, viewport))
                  setIsDragging(false)
                }
              }}
              onPointerCancel={() => {
                dragRef.current = null
                setIsDragging(false)
              }}
              onClick={(event) => {
                if (suppressClickRef.current) {
                  suppressClickRef.current = false
                  event.preventDefault()
                  event.stopPropagation()
                }
              }}
            />
          }
        >
          <LayoutTemplateIcon className="size-4" />
        </DropdownMenuTrigger>
        <DropdownMenuContent
          className="w-max! min-w-48"
          side={spotRef.current.side === "left" ? "right" : "left"}
          align="end"
          sideOffset={8}
        >
          <DropdownMenuGroup>
            <DropdownMenuLabel>{title}</DropdownMenuLabel>
            <DropdownMenuItem onClick={onBack}>
              <ChevronLeftIcon />
              Back to Blocks
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={() => setTheme(isDark ? "light" : "dark")}
            >
              {isDark ? <SunIcon /> : <MoonIcon />}
              {isDark ? "Light theme" : "Dark theme"}
            </DropdownMenuItem>
          </DropdownMenuGroup>
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={onRestart}>
            <RotateCcwIcon />
            Restart block
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  )
}

function FullScreenBlockViewer({
  id,
  title,
  onBack,
}: {
  id: string
  title: string
  onBack: () => void
}) {
  const [restartKey, setRestartKey] = useState(0)
  return (
    <div
      className="block-viewer-host"
      data-explorer-route={writeExplorerRoute({ page: "block", name: id })}
    >
      <iframe
        key={`${id}:${restartKey}`}
        className="block-viewer-frame"
        src={writePreview({ kind: "block", id })}
        title={title}
      />
      <BlockBubble
        title={title}
        onBack={onBack}
        onRestart={() => setRestartKey((count) => count + 1)}
      />
    </div>
  )
}

export { FullScreenBlockViewer }
