"use client"

import * as React from "react"
import { cva } from "class-variance-authority"
import { cn } from "cn"

import {
  createBotFaceEyeMorph,
  getBotFaceMorphedEyePath,
  stepBotFaceEyeMorph,
} from "@/registry/bases/__base__/lib/bot-face-eye-morph"
import {
  BOT_FACE_SIZES,
  type BotFaceColor,
  type BotFaceEyes,
  type BotFaceGaze,
  type BotFaceShape,
  type BotFaceSize,
  clampBotFaceGaze,
  getBotFaceBlink,
  getBotFaceCustomColors,
  getBotFaceGaze,
  getBotFacePath,
  getBotFacePhase,
  isBotFaceNamedColor,
} from "@/registry/bases/__base__/lib/bot-face-model"
import {
  BOT_FACE_GAZE_TRAVEL,
  type BotFacePose,
  type BotFaceState,
  createBotFaceMotion,
  getBotFaceBlinkOpening,
  getBotFaceTarget,
  stepBotFaceMotion,
  stepBotFacePlayback,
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
// face's place in the viewport may have.
const facePointer = {
  point: null as { x: number; y: number } | null,
  touchedAt: -Infinity,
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
      facePointer.touchedAt =
        event.pointerType === "mouse" ? Infinity : performance.now()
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

type BotFaceProps = Omit<React.ComponentProps<"span">, "color" | "children"> & {
  shape?: BotFaceShape
  color?: BotFaceColor
  eyes?: BotFaceEyes
  size?: BotFaceSize
  state?: BotFaceState
  animated?: boolean
  blink?: boolean
  followPointer?: boolean
  gaze?: BotFaceGaze
}

function BotFace({
  className,
  shape = "squircle",
  color = "primary",
  eyes = "slant",
  size = "default",
  state = "idle",
  animated = true,
  blink = true,
  followPointer = true,
  gaze,
  style,
  ref,
  "aria-label": label,
  ...props
}: BotFaceProps) {
  const namedColor = isBotFaceNamedColor(color) ? color : undefined
  const customColor = namedColor ? undefined : getBotFaceCustomColors(color)
  const phase = getBotFacePhase(React.useId())
  const root = React.useRef<HTMLSpanElement>(null)
  const face = React.useRef<HTMLSpanElement>(null)
  const eyeGroup = React.useRef<HTMLSpanElement>(null)
  const eyelids = React.useRef<HTMLSpanElement>(null)
  const leftEye = React.useRef<SVGPathElement>(null)
  const rightEye = React.useRef<SVGPathElement>(null)
  // React owns the initial SVG; the adapter owns subsequent poses, including
  // interrupted ones. Rendering a new state's d here would jump before a frame.
  const [initial] = React.useState(() =>
    createBotFaceEyeMorph(getBotFaceTarget(state), eyes, state)
  )
  const eyeMorph = React.useRef(initial)
  const motion = React.useRef(createBotFaceMotion(state))
  const clock = React.useRef(0)
  const playback = React.useRef({ state, elapsed: 0 })
  const controller = React.useRef<{ sync: () => void } | null>(null)
  const gazeX = gaze?.x
  const gazeY = gaze?.y
  const readInputs = React.useEffectEvent(() => ({
    state,
    eyes,
    animated,
    blink,
    followPointer,
    gazeX,
    gazeY,
  }))

  React.useEffect(() => {
    const element = root.current
    const body = face.current
    const pupils = eyeGroup.current
    const lids = eyelids.current
    const left = leftEye.current
    const right = rightEye.current
    if (!element || !body || !pupils || !lids || !left || !right) return
    let stopFrames: (() => void) | null = null
    let moveDuration = 0
    let settleDuration = 0
    let isMotionEnabled = false
    let bounds: DOMRect | null = null
    let measuredAt = -1
    // What is on screen, so a face holding still writes nothing.
    const painted: string[] = []
    const write = (index: number, value: string, apply: () => void) => {
      if (painted[index] === value) return
      painted[index] = value
      apply()
    }
    const paint = (pose: BotFacePose, opening: number) => {
      const turn = `rotate(${pose.tilt.toFixed(2)}deg) rotateX(${pose.pitch.toFixed(2)}deg) rotateY(${pose.yaw.toFixed(2)}deg)`
      const look = `translate(${(pose.gazeX * BOT_FACE_GAZE_TRAVEL).toFixed(2)}%, ${(pose.gazeY * BOT_FACE_GAZE_TRAVEL).toFixed(2)}%)`
      const lid = `scaleY(${getBotFaceBlinkOpening(pose, opening).toFixed(3)})`
      const leftPath = getBotFaceMorphedEyePath(eyeMorph.current, "left")
      const rightPath = getBotFaceMorphedEyePath(eyeMorph.current, "right")
      write(0, turn, () => (body.style.transform = turn))
      write(1, look, () => (pupils.style.transform = look))
      write(2, lid, () => (lids.style.transform = lid))
      write(3, leftPath, () => left.setAttribute("d", leftPath))
      write(4, rightPath, () => right.setAttribute("d", rightPath))
    }
    const getPointer = (inputs: ReturnType<typeof readInputs>, now: number) => {
      const { point, touchedAt } = facePointer
      return inputs.state === "idle" &&
        inputs.followPointer &&
        point &&
        now - touchedAt < 1400
        ? point
        : null
    }
    // The face's place matters only while its eyes follow the pointer, and
    // changes only when something scrolled, resized or moved it.
    const read = ({ now }: Frame) => {
      if (measuredAt === facePointer.version || !getPointer(readInputs(), now))
        return
      measuredAt = facePointer.version
      bounds = element.getBoundingClientRect()
    }
    const draw = ({ now, delta: sinceLast }: Frame) => {
      const inputs = readInputs()
      const delta = Math.min(sinceLast, 64)
      clock.current += delta
      const elapsed = clock.current + phase
      playback.current = stepBotFacePlayback(
        playback.current,
        inputs.state,
        delta
      )
      const gestureTime =
        playback.current.elapsed + (inputs.state === "idle" ? phase : 0)
      const target = getBotFaceTarget(inputs.state, gestureTime)
      const pointer = getPointer(inputs, now)
      const attention =
        inputs.gazeX !== undefined && inputs.gazeY !== undefined
          ? clampBotFaceGaze({ x: inputs.gazeX, y: inputs.gazeY })
          : pointer && bounds
            ? getBotFaceGaze(pointer.x, pointer.y, bounds)
            : { x: target.gazeX, y: target.gazeY }
      target.gazeX = attention.x
      target.gazeY = attention.y
      eyeMorph.current = stepBotFaceEyeMorph(
        eyeMorph.current,
        target,
        inputs.eyes,
        inputs.state,
        delta,
        (moveDuration + settleDuration) / 2
      )
      motion.current = stepBotFaceMotion(
        motion.current,
        target,
        delta,
        moveDuration,
        settleDuration
      )
      paint(motion.current.pose, getBotFaceBlink(elapsed, inputs.blink))
    }
    const sync = () => {
      const inputs = readInputs()
      const computed = getComputedStyle(element)
      const parseDuration = (role: string) => {
        const value = computed.getPropertyValue(`--motion-${role}`).trim()
        return Number.parseFloat(value) * (value.endsWith("ms") ? 1 : 1000)
      }
      const scale = Number.parseFloat(
        computed.getPropertyValue("--motion-scale")
      )
      moveDuration = parseDuration("move") * scale
      settleDuration = parseDuration("settle") * scale
      isMotionEnabled =
        inputs.animated &&
        !isMotionReduced() &&
        scale > 0 &&
        computed.getPropertyValue("--motion-speed").trim() !== "3"
      if (!isMotionEnabled) {
        stopFrames?.()
        stopFrames = null
        const target = {
          ...getBotFaceTarget(inputs.state),
          gazeX: 0,
          gazeY: 0,
          tilt: 0,
          pitch: 0,
          yaw: 0,
        }
        motion.current = stepBotFaceMotion(motion.current, target, 0, 0, 0)
        eyeMorph.current = stepBotFaceEyeMorph(
          eyeMorph.current,
          target,
          inputs.eyes,
          inputs.state,
          0,
          0
        )
        paint(target, 1)
        return
      }
      // Runs only while the face is on screen in a visible page.
      stopFrames ??= startFrames({ read, write: draw }, element)
    }
    controller.current = { sync }
    const unsubscribe = subscribeToMotionScopes(sync)
    const releasePointer = trackFacePointer()
    sync()
    return () => {
      controller.current = null
      stopFrames?.()
      stopFrames = null
      unsubscribe()
      releasePointer()
    }
  }, [phase])

  React.useLayoutEffect(() => {
    controller.current?.sync()
  }, [state, eyes, animated, blink, followPointer, gazeX, gazeY])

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
      <span
        ref={face}
        data-slot="bot-face-body"
        className="absolute inset-0 block"
      >
        <svg
          data-slot="bot-face-shape"
          viewBox="0 0 100 100"
          fill="currentColor"
          className="absolute inset-0 size-full"
          aria-hidden="true"
        >
          <path d={getBotFacePath(shape)} />
        </svg>
        <span
          ref={eyeGroup}
          data-slot="bot-face-gaze"
          className="absolute inset-0 block"
        >
          <span
            ref={eyelids}
            data-slot="bot-face-eyes"
            className="absolute inset-0 block origin-center"
          >
            <svg
              viewBox="0 0 100 100"
              className="size-full"
              fill={customColor?.eyes ?? `var(${getBotFaceEyeToken(color)})`}
              aria-hidden="true"
            >
              <path
                ref={leftEye}
                data-slot="bot-face-eye"
                d={getBotFaceMorphedEyePath(initial, "left")}
              />
              <path
                ref={rightEye}
                data-slot="bot-face-eye"
                d={getBotFaceMorphedEyePath(initial, "right")}
              />
            </svg>
          </span>
        </span>
      </span>
    </span>
  )
}

export {
  BotFace,
  type BotFaceProps,
  type BotFaceShape,
  type BotFaceColor,
  type BotFaceEyes,
  type BotFaceSize,
  type BotFaceGaze,
  type BotFaceState,
}
