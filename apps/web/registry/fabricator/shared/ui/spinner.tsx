"use client"

import * as React from "react"
import { cn } from "cn"

import { pauseUnseen } from "@/registry/bases/__base__/lib/motion-policy"
import {
  getSpinnerAnimationName,
  getSpinnerDots,
  getSpinnerDuration,
  getSpinnerOpacity,
  getSpinnerPatterns,
  getSpinnerPolygonPoints,
  getSpinnerStroke,
  resolveSpinnerVariant,
  SPINNER_ARC,
  SPINNER_DETAIL_SIZE,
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
  isKnown: boolean
): SpinnerDotStyle {
  const name = getSpinnerAnimationName(pattern)
  return {
    "--spinner-travel-x": `${dot.travelX}px`,
    "--spinner-travel-y": `${dot.travelY}px`,
    animationName: isKnown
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
    // Nothing watched <html> since the first render read it, and an app's
    // FabricatorRoot writes its theme there in between.
    pageLook = null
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

// Use the rendered viewport, including sizes inherited from badges and buttons.
// Share the observer across loading rows. Only a threshold crossing rerenders.
const sizeListeners = new WeakMap<Element, (compact: boolean) => void>()
let sizeObserver: ResizeObserver | undefined

function useCompactSpinner(element: React.RefObject<SVGSVGElement | null>) {
  const [compact, setCompact] = React.useState(false)
  React.useLayoutEffect(() => {
    const node = element.current
    if (!node || typeof ResizeObserver === "undefined") return
    sizeObserver ??= new ResizeObserver((entries) => {
      for (const { target, contentRect } of entries) {
        sizeListeners.get(target)?.(
          Math.min(contentRect.width, contentRect.height) < SPINNER_DETAIL_SIZE
        )
      }
    })
    let previous = false
    sizeListeners.set(node, (next) => {
      if (previous === next) return
      previous = next
      setCompact(next)
    })
    sizeObserver.observe(node)
    return () => {
      sizeObserver?.unobserve(node)
      sizeListeners.delete(node)
    }
  }, [element])
  return compact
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
  const compact = useCompactSpinner(element)
  const look = useSpinnerLook(element, variant !== undefined)
  // Once the pattern is known it's the only one mounted, so it shows itself.
  // Before that (on the server) the look's variables pick it.
  const isKnown = variant !== undefined || look !== null
  React.useEffect(() => {
    if (animated && element.current) return pauseUnseen(element.current)
  }, [animated])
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
        // Block, like icons under preflight: an inline SVG sits on a line box
        // and drops below the centre of a wrapper shorter than its leading.
        className={cn("cn-spinner block shrink-0", className)}
        {...props}
      >
        {getSpinnerPatterns(variant, look).map((pattern) => (
          <g
            key={`${pattern}-${compact}`}
            data-slot="spinner-pattern"
            data-variant={pattern}
            focusable="false"
            style={{
              display: isKnown
                ? "inline"
                : `var(--spinner-${pattern}, ${pattern === "orbit" ? "inline" : "none"})`,
            }}
          >
            {pattern === "ring" ? (
              <g
                data-spinner-motion=""
                style={{
                  transformOrigin: "12px 12px",
                  animationName: isKnown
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
                  strokeWidth={getSpinnerStroke(compact)}
                  opacity=".22"
                />
                <path
                  d={SPINNER_ARC}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={getSpinnerStroke(compact)}
                  strokeLinecap="round"
                />
              </g>
            ) : (
              getSpinnerDots(pattern, compact).map((dot) => (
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
                      opacity={getSpinnerOpacity(dot)}
                      style={getDotStyle(pattern, dot, duration, isKnown)}
                    />
                  ) : (
                    <rect
                      data-slot="spinner-dot"
                      data-spinner-motion=""
                      x={dot.x - dot.width / 2}
                      y={dot.y - dot.height / 2}
                      width={dot.width}
                      height={dot.height}
                      rx={
                        dot.shape === "circle" || pattern === "equalizer"
                          ? dot.width / 2
                          : 0.8
                      }
                      opacity={getSpinnerOpacity(dot)}
                      style={getDotStyle(pattern, dot, duration, isKnown)}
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
