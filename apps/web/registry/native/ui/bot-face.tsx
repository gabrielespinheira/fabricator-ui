import * as React from "react"
import { cva } from "class-variance-authority"
import { cn } from "cn"
import { type GestureResponderEvent, View } from "react-native"
import Animated, {
  runOnUI,
  useAnimatedProps,
  useAnimatedStyle,
  useFrameCallback,
  useSharedValue,
} from "react-native-reanimated"
import Svg, { Path } from "react-native-svg"
import { useCSSVariable, useResolveClassNames } from "uniwind"

import { BOT_FACE_EYE_EDGE } from "@/registry/fabricator/shared/lib/bot-face-eye-morph"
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
} from "@/registry/fabricator/shared/lib/bot-face-model"
import {
  BOT_FACE_ENERGY,
  type BotFaceEnergy,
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
} from "@/registry/fabricator/shared/lib/bot-face-motion"
import { useMotion } from "@/registry/native/lib/motion"
import { useAppActive } from "@/registry/native/lib/motion-policy"

const AnimatedPath = Animated.createAnimatedComponent(Path)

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

// An Svg clips to its own bounds, so the ones that draw past the face are
// larger than it by three tenths on every side. Its size props win over `style`.
const ROOMY = {
  viewBox: "-30 -30 160 160",
  width: "160%",
  height: "160%",
  style: { position: "absolute", left: "-30%", top: "-30%" },
} as const

type BotFaceActions = {
  /** Plays a gesture once, over whatever the state is doing. */
  play: (gesture: BotFaceGesture) => void
}

type BotFaceProps = Omit<React.ComponentProps<typeof View>, "children"> & {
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
  "aria-label": ariaLabel,
  accessibilityLabel,
  onTouchStart,
  onTouchMove,
  onTouchEnd,
  onTouchCancel,
  onLayout,
  ...props
}: BotFaceProps) {
  const namedColor = isBotFaceNamedColor(color) ? color : undefined
  const customColor = namedColor ? undefined : getBotFaceCustomColors(color)
  const label = ariaLabel ?? accessibilityLabel
  const move = useMotion("move")
  const settle = useMotion("settle")
  const speed = useCSSVariable("--motion-speed")
  const isActive = useAppActive()
  const isAnimated =
    animated && !move.isReduced && !move.isOff && Number(speed) !== 3
  const pace = getBotFacePace(move.enterMs, settle.enterMs)
  const classes = cn(
    "relative shrink-0",
    botFaceVariants({ color: namedColor }),
    className
  )
  const resolved = useResolveClassNames(classes)
  const eyeToken = useCSSVariable(getBotFaceEyeToken(color))
  const fill =
    customColor?.fill ??
    (typeof resolved.color === "string" ? resolved.color : undefined)
  const eyeFill =
    customColor?.eyes ?? (typeof eyeToken === "string" ? eyeToken : undefined)
  const dimension = BOT_FACE_SIZES[size]
  const width = useSharedValue<number>(dimension)
  const height = useSharedValue<number>(dimension)
  const seed = getBotFacePhase(React.useId())
  const figure = React.useMemo(
    () => getBotFaceFigure(shape, eyes),
    [shape, eyes]
  )
  const [initial] = React.useState(() => {
    const motion = createBotFaceMotion(state, figure, seed)
    return { motion, frame: drawBotFace(motion, { figure, blink }) }
  })
  const motion = useSharedValue(initial.motion)
  const frame = useSharedValue(initial.frame)
  const isPressed = useSharedValue(false)
  // Where a touch is, and until when the face looks at it.
  const touch = useSharedValue({ x: 0, y: 0, until: 0 })
  const gazeX = gaze?.x
  const gazeY = gaze?.y

  // The app's loudness, handed to the UI thread while it matters.
  const level = useSharedValue<number | null>(null)
  const readLevel = React.useEffectEvent(() =>
    Math.min(1, Math.max(0, voiceLevel?.() ?? 0))
  )
  const isVoiced =
    voiceLevel !== undefined && isAnimated && isActive && hasBotFaceVoice(state)
  React.useEffect(() => {
    if (!isVoiced) return
    let request = requestAnimationFrame(function read() {
      level.set(readLevel())
      request = requestAnimationFrame(read)
    })
    return () => {
      cancelAnimationFrame(request)
      level.set(null)
    }
  }, [isVoiced, level])

  React.useEffect(() => {
    if (isAnimated) return
    const still = createBotFaceMotion(state, figure, seed)
    // Drawing writes to the rig, which the UI thread owns once it is set.
    frame.set(drawBotFace(still, { figure, blink: false }))
    motion.set(still)
  }, [isAnimated, state, figure, seed, motion, frame])

  const lastFrame = useSharedValue<{ slot: number; at: number | null }>({
    slot: -1,
    at: null,
  })
  const frameCallback = useFrameCallback((info) => {
    const face = motion.get()
    const { x, y, until } = touch.get()
    const isPlayedWith =
      isPressed.get() ||
      face.gesture !== null ||
      (state === "idle" && face.clock < until)
    // Faces with the same rate draw on the same frames.
    if (frameRate && frameRate > 0 && !isPlayedWith) {
      const slot = Math.floor(((info.timestamp + 0.5) * frameRate) / 1000)
      if (slot === lastFrame.get().slot) return
      lastFrame.set({ slot, at: lastFrame.get().at })
    }
    const { at, slot } = lastFrame.get()
    const delta = at === null ? 0 : info.timestamp - at
    lastFrame.set({ slot, at: info.timestamp })
    const input = {
      state,
      figure,
      energy: BOT_FACE_ENERGY[energy],
      blink,
      attention:
        gazeX !== undefined && gazeY !== undefined
          ? clampBotFaceGaze({ x: gazeX, y: gazeY })
          : state === "idle" && face.clock < until
            ? { x, y }
            : null,
      level: level.get(),
      isPressed: isPressed.get(),
    }
    // The face lives on the UI thread and moves on in place.
    stepBotFaceMotion(
      face,
      input,
      Math.min(delta, Math.max(64, 2000 / (frameRate || 60))) * pace
    )
    frame.set(drawBotFace(face, input))
  }, false)

  React.useEffect(() => {
    lastFrame.set({ slot: -1, at: null })
    frameCallback.setActive(isAnimated && isActive)
    return () => frameCallback.setActive(false)
  }, [frameCallback, isAnimated, isActive, lastFrame])

  React.useImperativeHandle(
    actionsRef,
    () => ({
      play: (gesture) => {
        if (!isAnimated) return
        runOnUI(() => {
          "worklet"
          playBotFaceGesture(motion.get(), gesture)
        })()
      },
    }),
    [isAnimated, motion]
  )

  const bodyStyle = useAnimatedStyle(() => {
    const [a, b, c, d, x, y] = frame.get().body
    return {
      transform: [
        {
          matrix: [
            a,
            b,
            0,
            0,
            c,
            d,
            0,
            0,
            0,
            0,
            1,
            0,
            (x * width.get()) / 100,
            (y * height.get()) / 100,
            0,
            1,
          ],
        },
      ],
    }
  })
  const turnStyle = useAnimatedStyle(() => {
    const { turn, middle } = frame.get()
    const x = ((middle.x - 50) * width.get()) / 100
    const y = ((middle.y - 50) * height.get()) / 100
    return {
      transform: [
        { translateX: x },
        { translateY: y },
        { rotate: `${turn}deg` },
        { translateX: -x },
        { translateY: -y },
      ],
    }
  })
  const shapeProps = useAnimatedProps(() => ({ d: frame.get().shape }))
  const markProps = useAnimatedProps(() => ({ d: frame.get().mark }))
  const cheekProps = useAnimatedProps(() => ({
    d: frame.get().cheeks,
    fillOpacity: frame.get().cheekOpacity,
  }))
  const leftProps = useAnimatedProps(() => ({ d: frame.get().left }))
  const rightProps = useAnimatedProps(() => ({ d: frame.get().right }))
  const glintProps = useAnimatedProps(() => ({ d: frame.get().glints }))

  const lookAtTouch = (event: GestureResponderEvent, isPress: boolean) => {
    if (!followPointer || !isAnimated) return
    const { x, y } = getBotFaceGaze(
      event.nativeEvent.locationX,
      event.nativeEvent.locationY,
      { x: 0, y: 0, width: width.get(), height: height.get() }
    )
    runOnUI(() => {
      "worklet"
      const face = motion.get()
      touch.set({ x, y, until: face.clock + 1400 })
      if (!isPress) return
      isPressed.set(true)
      pokeBotFace(face)
    })()
  }

  return (
    <View
      data-slot="bot-face"
      data-shape={shape}
      data-color={color}
      data-eyes={eyes}
      data-size={size}
      data-state={state}
      data-animated={animated}
      role={label ? "img" : undefined}
      accessible={Boolean(label)}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className={classes}
      style={[{ width: dimension, height: dimension }, style]}
      onLayout={(event) => {
        width.set(event.nativeEvent.layout.width)
        height.set(event.nativeEvent.layout.height)
        onLayout?.(event)
      }}
      onTouchStart={(event) => {
        lookAtTouch(event, true)
        onTouchStart?.(event)
      }}
      onTouchMove={(event) => {
        lookAtTouch(event, false)
        onTouchMove?.(event)
      }}
      onTouchEnd={(event) => {
        isPressed.set(false)
        onTouchEnd?.(event)
      }}
      onTouchCancel={(event) => {
        isPressed.set(false)
        onTouchCancel?.(event)
      }}
      {...props}
    >
      <Svg data-slot="bot-face-mark" pointerEvents="none" {...ROOMY}>
        <AnimatedPath
          d={initial.frame.mark}
          fill={fill}
          animatedProps={markProps}
        />
      </Svg>
      <Animated.View
        data-slot="bot-face-body"
        pointerEvents="none"
        className="absolute inset-0"
        style={bodyStyle}
      >
        <Animated.View className="absolute inset-0" style={turnStyle}>
          <Svg data-slot="bot-face-shape" {...ROOMY}>
            <AnimatedPath
              d={initial.frame.shape}
              fill={fill}
              animatedProps={shapeProps}
            />
          </Svg>
        </Animated.View>
        <View data-slot="bot-face-gaze" className="absolute inset-0">
          <Svg
            data-slot="bot-face-eyes"
            viewBox="0 0 100 100"
            width="100%"
            height="100%"
          >
            <AnimatedPath
              d={initial.frame.cheeks}
              fill={eyeFill}
              fillOpacity={initial.frame.cheekOpacity}
              animatedProps={cheekProps}
            />
            <AnimatedPath
              data-slot="bot-face-eye"
              d={initial.frame.left}
              fill={eyeFill}
              stroke={eyeFill}
              strokeWidth={BOT_FACE_EYE_EDGE * 2}
              strokeLinejoin="round"
              animatedProps={leftProps}
            />
            <AnimatedPath
              data-slot="bot-face-eye"
              d={initial.frame.right}
              fill={eyeFill}
              stroke={eyeFill}
              strokeWidth={BOT_FACE_EYE_EDGE * 2}
              strokeLinejoin="round"
              animatedProps={rightProps}
            />
            <AnimatedPath
              d={initial.frame.glints}
              fill={fill}
              animatedProps={glintProps}
            />
          </Svg>
        </View>
      </Animated.View>
    </View>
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
