"use client"

import * as React from "react"
import { cn } from "cn"

import {
  getSpinnerAnimationName,
  getSpinnerDots,
  getSpinnerDuration,
  getSpinnerPatterns,
  getSpinnerPolygonPoints,
  resolveSpinnerVariant,
  SPINNER_STYLES,
  type SpinnerDot,
  type SpinnerVariant,
} from "@/registry/bases/__base__/lib/spinner-model"

type SpinnerDotStyle = React.CSSProperties & {
  "--spinner-travel-x": string
  "--spinner-travel-y": string
}

function getDotStyle(
  pattern: SpinnerVariant,
  dot: SpinnerDot,
  duration: number,
  isExplicit: boolean
): SpinnerDotStyle {
  const name = getSpinnerAnimationName(pattern)
  return {
    "--spinner-travel-x": `${dot.travelX}px`,
    "--spinner-travel-y": `${dot.travelY}px`,
    animationName: isExplicit
      ? name
      : `var(--spinner-${pattern}-animation, ${pattern === "orbit" ? name : "none"})`,
    animationDuration: `${duration}ms`,
    animationTimingFunction: "linear",
    animationDelay: `${-dot.phase * duration}ms`,
    animationIterationCount: "infinite",
  }
}

// The look's pattern, read once for the page: a spinner mounts that pattern
// alone instead of all of them with one shown (about 480 elements each). The
// look sets it on <html>, so only changes there are watched.
const lookListeners = new Set<() => void>()
let lookObserver: MutationObserver | null = null
let pageLook: SpinnerVariant | null = null

function readLook(element: Element) {
  return resolveSpinnerVariant(
    getComputedStyle(element).getPropertyValue("--spinner-variant")
  )
}

function getPageLook() {
  pageLook ??= readLook(document.documentElement)
  return pageLook
}

function getServerLook() {
  return null
}

function subscribeToPageLook(listener: () => void) {
  lookListeners.add(listener)
  if (!lookObserver) {
    lookObserver = new MutationObserver(() => {
      pageLook = null
      for (const notify of lookListeners) notify()
    })
    lookObserver.observe(document.documentElement, { attributes: true })
  }
  return () => {
    lookListeners.delete(listener)
    if (lookListeners.size > 0) return
    lookObserver?.disconnect()
    lookObserver = null
    pageLook = null
  }
}

/**
 * The pattern to mount when `variant` doesn't name one: the page's look, or the
 * look of a region that sets its own. Null on the server and while hydrating.
 */
function useSpinnerLook(
  element: React.RefObject<SVGSVGElement | null>,
  isNamed: boolean
) {
  const page = React.useSyncExternalStore(
    subscribeToPageLook,
    getPageLook,
    getServerLook
  )
  const [region, setRegion] = React.useState<SpinnerVariant | null>(null)
  React.useLayoutEffect(() => {
    if (isNamed || !element.current || page === null) return
    const own = readLook(element.current)
    const next = own === page ? null : own
    // Setting the same value can still render once more; 200 loading rows
    // would each do it on a look change.
    if (next !== region) setRegion(next)
  }, [element, isNamed, page, region])
  return region ?? page
}

type SpinnerProps = React.ComponentProps<"svg"> & {
  variant?: SpinnerVariant
  speed?: number
  animated?: boolean
}

function Spinner({
  className,
  variant,
  speed = 1,
  animated = true,
  children,
  ref,
  ...props
}: SpinnerProps) {
  const duration = getSpinnerDuration(speed)
  const element = React.useRef<SVGSVGElement | null>(null)
  const attach = React.useCallback(
    (node: SVGSVGElement | null) => {
      element.current = node
      if (typeof ref === "function") return ref(node)
      if (ref) ref.current = node
    },
    [ref]
  )
  const look = useSpinnerLook(element, variant !== undefined)
  return (
    <>
      <style href="fabricator-spinner" precedence="components">
        {SPINNER_STYLES}
      </style>
      <svg
        ref={attach}
        data-slot="spinner"
        data-animated={animated}
        role="status"
        aria-label="Loading"
        viewBox="0 0 24 24"
        fill="currentColor"
        className={cn("cn-spinner inline-block shrink-0", className)}
        {...props}
      >
        {getSpinnerPatterns(variant, look).map((pattern) => (
          <g
            key={pattern}
            data-slot="spinner-pattern"
            data-variant={pattern}
            focusable="false"
            style={{
              display: variant
                ? "inline"
                : `var(--spinner-${pattern}, ${pattern === "orbit" ? "inline" : "none"})`,
            }}
          >
            {pattern === "ring" ? (
              <g
                data-spinner-motion=""
                style={{
                  transformOrigin: "12px 12px",
                  animationName: variant
                    ? "fabricator-spinner-ring"
                    : "var(--spinner-ring-animation, none)",
                  animationDuration: `${duration}ms`,
                  animationTimingFunction: "linear",
                  animationIterationCount: "infinite",
                }}
              >
                <circle
                  cx="12"
                  cy="12"
                  r="9"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  opacity=".16"
                />
                <path
                  d="M12 3a9 9 0 0 1 9 9"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
              </g>
            ) : (
              getSpinnerDots(pattern).map((dot) => (
                <g
                  key={`${dot.x},${dot.y},${dot.phase}`}
                  opacity={dot.opacity}
                  transform={
                    dot.shape === "triangle" || dot.shape === "hexagon"
                      ? `translate(${dot.x - dot.width / 2}, ${dot.y - dot.height / 2})`
                      : undefined
                  }
                >
                  {dot.shape === "triangle" || dot.shape === "hexagon" ? (
                    <polygon
                      data-slot="spinner-dot"
                      data-spinner-motion=""
                      points={getSpinnerPolygonPoints(
                        dot.shape,
                        dot.width,
                        dot.height
                      )}
                      opacity={0.3 + dot.phase * 0.6}
                      style={getDotStyle(
                        pattern,
                        dot,
                        duration,
                        variant !== undefined
                      )}
                    />
                  ) : (
                    <rect
                      data-slot="spinner-dot"
                      data-spinner-motion=""
                      x={dot.x - dot.width / 2}
                      y={dot.y - dot.height / 2}
                      width={dot.width}
                      height={dot.height}
                      rx={dot.shape === "circle" ? dot.width / 2 : 0.6}
                      opacity={0.3 + dot.phase * 0.6}
                      style={getDotStyle(
                        pattern,
                        dot,
                        duration,
                        variant !== undefined
                      )}
                    />
                  )}
                </g>
              ))
            )}
          </g>
        ))}
        {children}
      </svg>
    </>
  )
}

export { Spinner, type SpinnerProps, type SpinnerVariant }
