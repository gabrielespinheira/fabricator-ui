"use client"

import {
  cloneElement,
  createElement,
  Fragment,
  type ReactNode,
  type Ref,
  useEffect,
  useId,
  useImperativeHandle,
  useState,
} from "react"
import { animate } from "motion/react"

import type {
  AnimatedIconHandle,
  AnimatedIconProps,
  AnimatedIconTrigger,
} from "./animated-icon.js"
import type {
  AnimatedDrawing,
  AnimatedEase,
  AnimatedElement,
  AnimatedRig,
  AnimatedRigTrack,
  IconData,
  IconWeight,
} from "./generated/runtime/types.js"
import { renderIcon } from "./icon.js"
import { isMotionOff } from "./motion-preference.js"

type Values = Record<string, (number | null)[]>

/** The controls an icon follows when `trigger` is `"auto"`. */
const CONTROLS =
  "button,a[href],summary,label,[role=button],[role=link],[role^=menuitem],[role=tab],[role=option],[data-icon-trigger]"

const BEZIERS: Partial<Record<AnimatedEase, number[]>> = {
  out: [0.22, 1, 0.36, 1],
  inOut: [0.65, 0, 0.35, 1],
  launch: [0.55, 0, 0.9, 0.4],
}
const toEase = (ease: AnimatedEase) => BEZIERS[ease] ?? ease

/**
 * Plays a rig on the parts drawn inside an svg. Leaving springs every value
 * home; a hold rig keeps its end pose until then.
 */
function createPlayer(svg: { current: SVGSVGElement | null }) {
  let rig: AnimatedRig
  let loop: boolean | undefined
  let run = 0
  let isActive = false
  let isPlaying = false
  let isHolding = false
  /** Hover and focus hold a hold rig's end pose and replay a loop; a press or a ref plays once. */
  let canHold = false
  let canLoop = false

  /** The shapes a pathLength track draws, or the groups a part moves. */
  const targets = (part: number, isDrawn: boolean) => [
    ...(svg.current?.querySelectorAll<SVGElement>(
      `[data-${isDrawn ? "draw" : "part"}="${part}"]`
    ) ?? []),
  ]
  /** Durations stretch with `--motion-scale`; 0 stops motion like reduced motion does. */
  const getScale = (element: Element) => {
    const scale = Number.parseFloat(
      getComputedStyle(element).getPropertyValue("--motion-scale")
    )
    return isMotionOff(element) ? 0 : Number.isFinite(scale) ? scale : 1
  }
  const isEffect = (track: AnimatedRigTrack) =>
    rig.effects?.some(({ part }) => part === track.part)

  async function play() {
    const element = svg.current
    const scale = element ? getScale(element) : 0
    if (scale <= 0) return
    const playback = ++run
    isPlaying = true
    await Promise.all(
      rig.play.flatMap((track) => {
        const isDrawn = "pathLength" in track.values
        const values: Values = {}
        for (const [key, frames] of Object.entries(track.values))
          // Shapes start from where they are, so a replay never jumps.
          values[key] = isEffect(track) ? frames : [null, ...frames.slice(1)]
        // Motion's dash for pathLength repeats every 1 unless pathSpacing is
        // set, which leaves a dot at the path's end under a round cap.
        if (isDrawn) values.pathSpacing = track.values.pathLength!.map(() => 1)
        const shapes = targets(track.part, isDrawn)
        return shapes.length
          ? [
              animate(shapes, values as never, {
                duration: track.duration * scale,
                delay: (track.at ?? 0) * scale,
                ease: (Array.isArray(track.ease)
                  ? track.ease.map(toEase)
                  : track.ease && toEase(track.ease)) as never,
                times: track.times,
              }),
            ]
          : []
      })
    )
    if (playback !== run) return
    isPlaying = false
    if (rig.hold) {
      if (isActive && canHold) isHolding = true
      else home()
      return
    }
    for (const [part, values] of rig.reset ?? [])
      for (const group of targets(part, false))
        animate(group, values as never, { duration: 0 })
    if (isActive && loop && canLoop) void play()
  }

  function home() {
    run++
    isPlaying = isHolding = false
    const scale = (svg.current && getScale(svg.current)) || 1
    for (const track of rig.play) {
      const isDrawn = "pathLength" in track.values
      const values: Values = {}
      for (const key of Object.keys(track.values))
        values[key] = [
          isEffect(track) && key === "opacity"
            ? 0
            : +/^(scale|opacity|pathLength)/.test(key),
        ]
      if (isDrawn) values.pathSpacing = [1]
      const shapes = targets(track.part, isDrawn)
      if (shapes.length)
        animate(
          shapes,
          values as never,
          isDrawn || isEffect(track)
            ? { duration: 0.18 * scale }
            : { type: "spring", visualDuration: 0.32 * scale, bounce: 0.12 }
        )
    }
  }

  return {
    set(next: AnimatedRig, nextLoop: boolean | undefined) {
      rig = next
      loop = nextLoop
    },
    start(hold = false, repeat = hold) {
      isActive = true
      canHold = hold
      canLoop = repeat
      if (!isPlaying && !isHolding) void play()
    },
    /** The pointer or focus left: spring home, unless a press is still playing. */
    release() {
      if (isActive && canHold) {
        isActive = false
        home()
      }
    },
    stop() {
      isActive = false
      home()
    },
  }
}

type RigProps = Omit<AnimatedIconProps, "variant"> & {
  drawing: AnimatedDrawing
  rig: AnimatedRig
  weight: IconWeight
  ref?: Ref<AnimatedIconHandle>
}

export function RiggedIcon({
  drawing,
  rig,
  weight,
  trigger,
  loop,
  ref,
  ...props
}: RigProps) {
  const id = useId()
  const [svg] = useState(() => ({ current: null as SVGSVGElement | null }))
  const [player] = useState(() => createPlayer(svg))
  player.set(rig, loop)
  const mode: AnimatedIconTrigger = trigger ?? (ref ? "manual" : "auto")

  useImperativeHandle(
    ref,
    () => ({
      startAnimation: () => player.start(false, true),
      stopAnimation: player.stop,
    }),
    [player]
  )

  useEffect(() => {
    const element = svg.current
    if (!element || mode === "manual") return
    const target =
      (mode !== "hover" && element.parentElement?.closest(CONTROLS)) || element
    const controller = new AbortController()
    const listeners: Record<string, (event: PointerEvent) => void> =
      mode === "click"
        ? { click: () => player.start() }
        : {
            pointerenter: (event) =>
              player.start(event.pointerType === "mouse"),
            pointerleave: player.release,
            focusin: () => {
              if (target.matches(":focus-visible")) player.start(true)
            },
            focusout: () => {
              if (!target.matches(":hover")) player.release()
            },
          }
    for (const [type, listener] of Object.entries(listeners))
      target.addEventListener(type, listener as EventListener, {
        signal: controller.signal,
      })
    return () => controller.abort()
  }, [mode, player, svg])

  const { parts } = rig
  const drawn = new Set(
    rig.play
      .filter((track) => "pathLength" in track.values)
      .map((track) => track.part)
  )
  const whole = parts.findIndex((part) => part.whole)
  /** A part and the parts it rides on, outermost first; the whole-drawing part wraps everything instead. */
  const chain = (part: number | undefined) => {
    const list: number[] = []
    for (let at = part; at !== undefined; at = parts[at]!.parent)
      if (!parts[at]!.whole) list.unshift(at)
    return list
  }
  const clipId = (part: number) => `fab-clip-${id}-${part}`
  const pivot = (part: number, hidden?: boolean) => ({
    "data-part": part,
    style: {
      transformBox: "view-box" as const,
      transformOrigin: `${parts[part]!.origin[0]}px ${parts[part]!.origin[1]}px`,
      ...(hidden && { opacity: 0 }),
    },
  })
  const clipped = (part: number, child: ReactNode, key?: string) =>
    parts[part]!.clip ? (
      <g key={key} clipPath={`url(#${clipId(part)})`}>
        {child}
      </g>
    ) : (
      <Fragment key={key}>{child}</Fragment>
    )
  const wrap = (levels: number[], child: ReactNode, key?: string) =>
    levels.reduceRight(
      (node, part, index) =>
        clipped(
          part,
          <g {...pivot(part)}>{node}</g>,
          index === 0 ? key : undefined
        ),
      child
    )

  const paint = props.color ?? "currentColor"
  const layers = {
    primary: drawing.node,
    secondary: drawing.secondary,
    cutout: drawing.cutout,
  } as Record<string, AnimatedElement[] | undefined>

  return renderIcon(
    drawing as IconData,
    { ...props, ref: svg },
    {
      maskId: id,
      allowOverflow: true,
      wrapShape(shape, layer, index) {
        const levels = chain(layers[layer]?.[index]?.[2])
        const draws = [...levels, whole].reverse().find((at) => drawn.has(at))
        const node =
          draws === undefined
            ? shape
            : cloneElement(shape, {
                pathLength: 1,
                "data-draw": draws,
              } as object)
        return (
          levels.length ? wrap(levels, node, String(shape.key)) : node
        ) as typeof shape
      },
      wrapArtwork(body) {
        const inside: ReactNode[] = []
        const outside: ReactNode[] = []
        for (const [index, effect] of (rig.effects ?? []).entries()) {
          if (effect.skip?.includes(weight)) continue
          const { part } = effect
          const { parent } = parts[part]!
          const [tag, attributes] = effect.shape
          const shape = createElement(tag, {
            ...attributes,
            fill: "none",
            stroke: paint,
          })
          const key = `effect-${index}`
          const node = clipped(part, <g {...pivot(part, true)}>{shape}</g>, key)
          const levels = chain(parent)
          // Every part rides on the whole-drawing part, and so do their effects.
          ;(whole >= 0 && parent !== undefined ? inside : outside).push(
            levels.length ? wrap(levels, node, key) : node
          )
        }
        const clips = parts.flatMap(({ clip }, part) =>
          clip ? (
            <clipPath
              key={part}
              id={clipId(part)}
              clipPathUnits="userSpaceOnUse"
            >
              <rect
                x={clip[0]}
                y={clip[1]}
                width={clip[2] - clip[0]}
                height={clip[3] - clip[1]}
              />
            </clipPath>
          ) : (
            []
          )
        )
        const artwork = [<Fragment key="artwork">{body}</Fragment>, ...inside]
        return [
          clips.length > 0 && <defs key="clips">{clips}</defs>,
          whole >= 0 ? wrap([whole], artwork, "whole") : artwork,
          outside,
        ]
      },
    }
  )
}

export function createAnimatedIcon(
  drawings: Record<IconWeight, AnimatedDrawing>,
  rig: AnimatedRig
) {
  return function AnimatedIcon({
    variant = "outline",
    ...props
  }: AnimatedIconProps & { ref?: Ref<AnimatedIconHandle> }) {
    return (
      <RiggedIcon
        drawing={drawings[variant]}
        rig={rig}
        weight={variant}
        {...props}
      />
    )
  }
}
