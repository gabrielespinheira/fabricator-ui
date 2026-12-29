"use client"

import * as React from "react"
import { cva } from "class-variance-authority"
import { cn } from "cn"

import { BOT_FACE_EYE_EDGE } from "@/registry/bases/__base__/lib/bot-face-eye-morph"
import {
  BOT_FACE_SIZES,
  type BotFaceColor,
  type BotFaceEyes,
  type BotFaceGaze,
  type BotFaceShape,
  type BotFaceSize,
  clampBotFaceGaze,
  getBotFaceCustomColors,
  getBotFaceGaze,
  getBotFacePhase,
  isBotFaceNamedColor,
} from "@/registry/bases/__base__/lib/bot-face-model"
import {
  BOT_FACE_ENERGY,
  type BotFaceEnergy,
  type BotFaceFrame,
  type BotFaceGesture,
  type BotFaceState,
  createBotFaceMotion,
  drawBotFace,
  getBotFaceFigure,
  getBotFacePace,
  hasBotFaceVoice,
  playBotFaceGesture,
  pokeBotFace,
  stepBotFaceMotion,
} from "@/registry/bases/__base__/lib/bot-face-motion"
import {
  type Frame,
  startFrames,
} from "@/registry/bases/__base__/lib/frame-scheduler"
import {
  isMotionReduced,
  subscribeToMotionScopes,
} from "@/registry/bases/__base__/lib/motion-policy"

// Where the pointer is, for every face on the page. One set of listeners: a
// roster of faces would otherwise add seven each. `version` moves whenever a
// face's place in the viewport may have. A pointer that rests loses their
// attention, and they go back to a life of their own.
const facePointer = {
  point: null as { x: number; y: number } | null,
  watchedUntil: -Infinity,
  version: 0,
}
let faceCount = 0
let stopPointer: (() => void) | null = null

function trackFacePointer() {
  if (faceCount++ === 0) {
    const controller = new AbortController()
    const { signal } = controller
    const passive = { passive: true, signal }
    const move = (event: PointerEvent) => {
      facePointer.point = { x: event.clientX, y: event.clientY }
      facePointer.watchedUntil =
        performance.now() + (event.pointerType === "mouse" ? 2400 : 1400)
      facePointer.version += 1
    }
    const leave = () => {
      facePointer.point = null
    }
    const shift = () => {
      facePointer.version += 1
    }
    window.addEventListener("pointermove", move, passive)
    window.addEventListener("pointerdown", move, passive)
    window.addEventListener("scroll", shift, { ...passive, capture: true })
    window.addEventListener("resize", shift, passive)
    window.addEventListener("blur", leave, { signal })
    document.addEventListener("pointerleave", leave, { signal })
    stopPointer = () => controller.abort()
  }
  return () => {
    if (--faceCount > 0) return
    stopPointer?.()
    stopPointer = null
    facePointer.point = null
  }
}

const botFaceVariants = cva("cn-bot-face", {
  variants: {
    color: {
      primary: "cn-bot-face-color-primary",
      secondary: "cn-bot-face-color-secondary",
      info: "cn-bot-face-color-info",
      success: "cn-bot-face-color-success",
      warning: "cn-bot-face-color-warning",
      destructive: "cn-bot-face-color-destructive",
      neutral: "cn-bot-face-color-neutral",
      gray: "cn-bot-face-color-gray",
      blue: "cn-bot-face-color-blue",
      indigo: "cn-bot-face-color-indigo",
      violet: "cn-bot-face-color-violet",
      pink: "cn-bot-face-color-pink",
      red: "cn-bot-face-color-red",
      orange: "cn-bot-face-color-orange",
      amber: "cn-bot-face-color-amber",
      green: "cn-bot-face-color-green",
      teal: "cn-bot-face-color-teal",
    },
  },
})

function getBotFaceEyeToken(color: BotFaceColor) {
  if (
    color === "primary" ||
    color === "secondary" ||
    color === "info" ||
    color === "success" ||
    color === "warning" ||
    color === "destructive"
  )
    return `--${color}-foreground`
  return "--background"
}

/** `grain` is the smallest change worth drawing, in hundredths of the face. */
function getBodyTransform(body: BotFaceFrame["body"], grain = 0.01) {
  const [a, b, c, d, x, y] = body
  const snap = (value: number, step: number) =>
    (Math.round(value / step) * step).toFixed(4)
  const matrix = [a, b, c, d].map((value) => snap(value, grain / 50)).join(",")
  return `translate(${snap(x, grain)}%,${snap(y, grain)}%) matrix(${matrix},0,0)`
}

function getTurn({ turn, middle }: BotFaceFrame) {
  return `rotate(${turn.toFixed(2)} ${middle.x.toFixed(2)} ${middle.y.toFixed(2)})`
}

type BotFaceActions = {
  /** Plays a gesture once, over whatever the state is doing. */
  play: (gesture: BotFaceGesture) => void
}

type BotFaceProps = Omit<React.ComponentProps<"span">, "color" | "children"> & {
  shape?: BotFaceShape
  color?: BotFaceColor
  eyes?: BotFaceEyes
  size?: BotFaceSize
  state?: BotFaceState
  animated?: boolean
  /** How much the body acts. The expression reads the same at each. */
  energy?: BotFaceEnergy
  blink?: boolean
  followPointer?: boolean
  gaze?: BotFaceGaze
  /** Frames a second while nobody interacts with it. Default: the display's own rate. */
  frameRate?: number
  /** The loudness, 0 to 1, of the voice it speaks with or hears, read every frame. */
  voiceLevel?: () => number
  actionsRef?: React.Ref<BotFaceActions>
}

function BotFace({
  className,
  shape = "squircle",
  color = "primary",
  eyes = "slant",
  size = "default",
  state = "idle",
  animated = true,
  energy = "default",
  blink = true,
  followPointer = true,
  gaze,
  frameRate,
  voiceLevel,
  actionsRef,
  style,
  ref,
  "aria-label": label,
  ...props
}: BotFaceProps) {
  const namedColor = isBotFaceNamedColor(color) ? color : undefined
  const customColor = namedColor ? undefined : getBotFaceCustomColors(color)
  const eyeColor = customColor?.eyes ?? `var(${getBotFaceEyeToken(color)})`
  const seed = getBotFacePhase(React.useId())
  const figure = React.useMemo(
    () => getBotFaceFigure(shape, eyes),
    [shape, eyes]
  )
  const root = React.useRef<HTMLSpanElement>(null)
  const body = React.useRef<HTMLSpanElement>(null)
  const silhouette = React.useRef<SVGPathElement>(null)
  const mark = React.useRef<SVGPathElement>(null)
  const cheeks = React.useRef<SVGPathElement>(null)
  const leftEye = React.useRef<SVGPathElement>(null)
  const rightEye = React.useRef<SVGPathElement>(null)
  const glints = React.useRef<SVGPathElement>(null)
  // React owns the first drawing; the effect owns every one after it, including
  // interrupted ones. Rendering a new state here would jump before a frame.
  const [initial] = React.useState(() => {
    const motion = createBotFaceMotion(state, figure, seed)
    return { motion, frame: drawBotFace(motion, { figure, blink }) }
  })
  const controller = React.useRef<{
    sync: () => void
    play: (gesture: BotFaceGesture) => void
  } | null>(null)
  const readInputs = React.useEffectEvent(() => ({
    state,
    figure,
    animated,
    blink,
    followPointer,
    frameRate,
    energy: BOT_FACE_ENERGY[energy],
    gaze: gaze ? clampBotFaceGaze(gaze) : null,
  }))
  const readLevel = React.useEffectEvent(() =>
    voiceLevel && hasBotFaceVoice(state)
      ? Math.min(1, Math.max(0, voiceLevel()))
      : null
  )

  React.useImperativeHandle(
    actionsRef,
    () => ({ play: (gesture) => controller.current?.play(gesture) }),
    []
  )

  React.useEffect(() => {
    const element = root.current
    const nodes = [body, silhouette, mark, cheeks, leftEye, rightEye, glints]
    if (!element || nodes.some((node) => !node.current)) return
    let { motion } = initial
    let stopFrames: (() => void) | null = null
    let isPressed = false
    let pace = 1
    let grain = 0.01
    let bounds: DOMRect | null = null
    let measuredAt = -1
    // What is on screen, so a face holding still writes nothing.
    const painted = new Map<string, string>()
    const write = (key: string, value: string, apply: () => void) => {
      if (painted.get(key) === value) return
      painted.set(key, value)
      apply()
    }
    const draw = (
      name: string,
      node: React.RefObject<SVGPathElement | null>,
      path: string
    ) => write(name, path, () => node.current?.setAttribute("d", path))
    const paint = () => {
      const frame = drawBotFace(motion, readInputs())
      const transform = getBodyTransform(frame.body, grain)
      write("body", transform, () => {
        if (body.current) body.current.style.transform = transform
      })
      const turn = getTurn(frame)
      write("turn", turn, () =>
        silhouette.current?.setAttribute("transform", turn)
      )
      const opacity = frame.cheekOpacity.toFixed(3)
      write("blush", opacity, () =>
        cheeks.current?.setAttribute("opacity", opacity)
      )
      draw("shape", silhouette, frame.shape)
      draw("mark", mark, frame.mark)
      draw("cheeks", cheeks, frame.cheeks)
      draw("left", leftEye, frame.left)
      draw("right", rightEye, frame.right)
      draw("glints", glints, frame.glints)
    }
    const isWatching = (inputs: ReturnType<typeof readInputs>, now: number) =>
      inputs.state === "idle" &&
      inputs.followPointer &&
      facePointer.point !== null &&
      now < facePointer.watchedUntil
    // The face's place matters only while its eyes follow the pointer, and
    // changes only when something scrolled, resized or moved it.
    const read = ({ now }: Frame) => {
      if (measuredAt === facePointer.version || !isWatching(readInputs(), now))
        return
      measuredAt = facePointer.version
      bounds = element.getBoundingClientRect()
    }
    const step = ({ now, delta }: Frame) => {
      const inputs = readInputs()
      const { point } = facePointer
      const attention =
        inputs.gaze ??
        (point && bounds && isWatching(inputs, now)
          ? getBotFaceGaze(point.x, point.y, bounds)
          : null)
      stepBotFaceMotion(
        motion,
        { ...inputs, attention, level: readLevel(), isPressed },
        // A slow face covers its whole frame; a stalled page doesn't leap.
        Math.min(delta, Math.max(64, 2000 / (inputs.frameRate || 60))) * pace
      )
      paint()
    }
    // Every frame while someone plays with the face.
    const rate = () => {
      const inputs = readInputs()
      return isPressed ||
        motion.gesture ||
        isWatching(inputs, performance.now())
        ? undefined
        : inputs.frameRate
    }
    // The look's timing where the face stands. False when it asks for none.
    const readMotion = () => {
      const computed = getComputedStyle(element)
      const readDuration = (role: string) => {
        const value = computed.getPropertyValue(`--motion-${role}`).trim()
        return Number.parseFloat(value) * (value.endsWith("ms") ? 1 : 1000)
      }
      const scale = Number.parseFloat(
        computed.getPropertyValue("--motion-scale")
      )
      pace = getBotFacePace(
        readDuration("move") * scale,
        readDuration("settle") * scale
      )
      // A twentieth of a pixel: less than anyone sees, and it lets a slow
      // breath skip most frames.
      grain = 5 / (Number.parseFloat(computed.width) || 80)
      return (
        scale > 0 && computed.getPropertyValue("--motion-speed").trim() !== "3"
      )
    }
    const sync = () => {
      const inputs = readInputs()
      if (inputs.animated && !isMotionReduced() && readMotion()) {
        // Runs only while the face is on screen in a visible page.
        stopFrames ??= startFrames({ read, write: step, rate }, element)
        return
      }
      stopFrames?.()
      stopFrames = null
      motion = createBotFaceMotion(inputs.state, inputs.figure, seed)
      paint()
    }
    const play = (gesture: BotFaceGesture) => {
      if (stopFrames) playBotFaceGesture(motion, gesture)
    }
    controller.current = { sync, play }

    const listeners = new AbortController()
    const { signal } = listeners
    element.addEventListener(
      "pointerdown",
      () => {
        if (!stopFrames || !readInputs().followPointer) return
        isPressed = true
        pokeBotFace(motion)
      },
      { passive: true, signal }
    )
    const release = () => {
      isPressed = false
    }
    window.addEventListener("pointerup", release, { signal })
    window.addEventListener("pointercancel", release, { signal })
    const unsubscribe = subscribeToMotionScopes(sync)
    const releasePointer = trackFacePointer()
    sync()
    return () => {
      controller.current = null
      stopFrames?.()
      stopFrames = null
      listeners.abort()
      unsubscribe()
      releasePointer()
    }
  }, [initial, seed])

  React.useLayoutEffect(() => {
    controller.current?.sync()
  }, [state, figure, animated, size])

  return (
    <span
      ref={(node) => {
        root.current = node
        if (typeof ref === "function") return ref(node)
        if (ref) ref.current = node
      }}
      data-slot="bot-face"
      data-shape={shape}
      data-color={color}
      data-eyes={eyes}
      data-size={size}
      data-state={state}
      data-animated={animated}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className={cn(
        "relative inline-block shrink-0 align-middle",
        botFaceVariants({ color: namedColor }),
        className
      )}
      style={{
        width: BOT_FACE_SIZES[size],
        height: BOT_FACE_SIZES[size],
        color: customColor?.fill,
        ...style,
      }}
      {...props}
    >
      <svg
        data-slot="bot-face-mark"
        viewBox="0 0 100 100"
        fill="currentColor"
        className="pointer-events-none absolute inset-0 size-full overflow-visible"
        aria-hidden="true"
      >
        <path ref={mark} d={initial.frame.mark} />
      </svg>
      <span
        ref={body}
        data-slot="bot-face-body"
        className="absolute inset-0 block"
        style={{ transform: getBodyTransform(initial.frame.body) }}
      >
        <svg
          data-slot="bot-face-shape"
          viewBox="0 0 100 100"
          fill="currentColor"
          className="absolute inset-0 size-full overflow-visible"
          aria-hidden="true"
        >
          <path
            ref={silhouette}
            d={initial.frame.shape}
            transform={getTurn(initial.frame)}
          />
        </svg>
        <span data-slot="bot-face-gaze" className="absolute inset-0 block">
          <svg
            data-slot="bot-face-eyes"
            viewBox="0 0 100 100"
            fill={eyeColor}
            className="size-full overflow-visible"
            aria-hidden="true"
          >
            <path
              ref={cheeks}
              d={initial.frame.cheeks}
              opacity={initial.frame.cheekOpacity.toFixed(3)}
            />
            <g
              stroke={eyeColor}
              strokeWidth={BOT_FACE_EYE_EDGE * 2}
              strokeLinejoin="round"
            >
              <path
                ref={leftEye}
                data-slot="bot-face-eye"
                d={initial.frame.left}
              />
              <path
                ref={rightEye}
                data-slot="bot-face-eye"
                d={initial.frame.right}
              />
            </g>
            <path ref={glints} fill="currentColor" d={initial.frame.glints} />
          </svg>
        </span>
      </span>
    </span>
  )
}

export {
  BotFace,
  type BotFaceActions,
  type BotFaceProps,
  type BotFaceShape,
  type BotFaceColor,
  type BotFaceEnergy,
  type BotFaceEyes,
  type BotFaceSize,
  type BotFaceGaze,
  type BotFaceGesture,
  type BotFaceState,
}
