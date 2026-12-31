import * as React from "react"
import { useComposedRefs } from "@rn-primitives/hooks"
import { cn } from "cn"
import { type LayoutChangeEvent, useWindowDimensions, View } from "react-native"
import Animated, {
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated"
import { useCSSVariable, useResolveClassNames } from "uniwind"

import {
  getTextMotionEffects,
  getTextMotionOrder,
  getTextMotionProgress,
  getTextMotionScramble,
  getTextMotionSpan,
  getTextMotionStagger,
  getTextMotionStarts,
  getTextMotionUnit,
  splitTextMotion,
  type TextMotionBy,
  type TextMotionEffect,
  type TextMotionFrom,
  type TextMotionLayer,
  type TextMotionLoop,
} from "@/registry/fabricator/shared/lib/text-motion-model"
import { useMotion } from "@/registry/native/lib/motion"
import { parseNumber } from "@/registry/native/lib/motion-tokens"
import {
  getTextMotionCaretWidth,
  getTextMotionFlipDepth,
  getTextMotionLoopTiming,
  getTextMotionPieceTiming,
  getTextMotionPose,
  getTextMotionScrambleFrame,
  getTextMotionWaveHeight,
  isTextMotionInView,
  type TextMotionPose,
} from "@/registry/native/lib/text-motion-native-model"
import { Text, TextClassContext, TextStyle } from "@/registry/native/ui/text"

// Text Motion: a string split into characters, words or lines that play in
// one after another. Effects are layers (fade, blur, rise, mask, scramble,
// …), each on its own property, so any set combines. Every time is a
// multiple of the reveal motion role, so the project's speed and the motion
// scale retime it, and Reduce Motion shows the full text.
//
// Nested Text on React Native can't be moved, scaled or faded piece by
// piece, so each piece is its own Reanimated view holding a Text, in a
// wrapping row. React Native has no per-view blur either: `blur` starts a
// piece faint instead (text-motion-native-model).
//
// The pieces are hidden from assistive technology and the root carries the
// whole string as its label, so a screen reader reads it once, whole.

type TextMotionTrigger = "mount" | "view"

type TextMotionState = "idle" | "playing" | "done" | "exit"

const NEVER_REDUCE = ReduceMotion.Never

type ViewRef = React.ComponentRef<typeof View>

type TextMotionGroupContextValue = {
  isPlaying: boolean
  starts: ReadonlyMap<string, number>
  register: (id: string, span: number) => void
  unregister: (id: string) => void
}

const TextMotionGroupContext =
  React.createContext<TextMotionGroupContextValue | null>(null)

// Inside a Rotate every text keeps to one line, as the website's nowrap does.

/**
 * Plays once it scrolls into view. React Native has no observer for a view
 * inside any scroller, so it measures itself a few times a second until its
 * top is well inside the screen, then stops.
 */
function useInViewOnce(
  ref: React.RefObject<ViewRef | null>,
  isWatching: boolean,
  onEnter: () => void
) {
  const { height } = useWindowDimensions()
  React.useEffect(() => {
    if (!isWatching) return
    let isDone = false
    const check = () =>
      ref.current?.measureInWindow((_x, y, _width, viewHeight) => {
        if (isDone || !isTextMotionInView(y, viewHeight, height)) return
        isDone = true
        clearInterval(timer)
        onEnter()
      })
    const timer = setInterval(check, 200)
    check()
    return () => {
      isDone = true
      clearInterval(timer)
    }
  }, [ref, isWatching, onEnter, height])
}

/**
 * Scrambled glyphs for each piece until its own entrance ends, on the same
 * timing as the pieces: the reveal duration, the piece's step and the
 * group's start.
 */
function useScramble(
  texts: string[],
  starts: number[],
  duration: number,
  isActive: boolean
) {
  const [frame, setFrame] = React.useState<string[] | null>(null)
  React.useEffect(() => {
    if (!isActive) return
    const frameLength = getTextMotionScrambleFrame(duration)
    const began = Date.now()
    const draw = () => {
      const elapsed = Date.now() - began
      const step = Math.floor(elapsed / frameLength)
      let isSettled = true
      const next = texts.map((text, index) => {
        const progress = getTextMotionProgress(
          elapsed,
          starts[index]!,
          duration
        )
        if (progress < 1) isSettled = false
        return getTextMotionScramble(text, progress, step)
      })
      setFrame(isSettled ? null : next)
      if (isSettled) clearInterval(timer)
    }
    const timer = setInterval(draw, frameLength)
    draw()
    return () => {
      clearInterval(timer)
      setFrame(null)
    }
  }, [texts, starts, duration, isActive])
  return isActive ? frame : null
}

type TextMotionBaseProps = Omit<
  React.ComponentProps<typeof View>,
  "children"
> & {
  className?: string
  /** The text. Line breaks (`\n`) are kept. */
  children: string
  /** Entrance layers, combined; or `type`, which plays alone. */
  effect?: TextMotionEffect
  /** Loops that run after the entrance: `shimmer`, `wave`, or both. */
  loop?: TextMotionLoop | TextMotionLoop[]
  /** What plays as one piece. Characters when typing, words otherwise. */
  by?: TextMotionBy
  /** Where the stagger starts. */
  from?: TextMotionFrom
  /**
   * The pieces' type: React Native has no inheritance, so text classes go
   * here or on a TextStyle around it, and `className` lays out the row.
   */
  textClassName?: string
}

/** How a text splits and when each piece plays, from the shared model. */
function useTextMotionPlan({
  children,
  effect,
  loop,
  by,
  from = "start",
}: Pick<TextMotionBaseProps, "children" | "effect" | "loop" | "by" | "from">) {
  const isTyping = effect === "type"
  const effectKey = [effect ?? ""].flat().join(" ")
  const layers = React.useMemo<TextMotionLayer[]>(
    () => (effect === "type" ? [] : getTextMotionEffects(effect)),
    // The key stands for a list written inline.
    [effectKey]
  )
  const unit = getTextMotionUnit(
    children,
    by ?? (isTyping ? "character" : "word")
  )
  const loops = loop === undefined ? [] : [loop].flat()
  const split = React.useMemo(
    () => splitTextMotion(children, unit),
    [children, unit]
  )
  const order = React.useMemo(
    () => getTextMotionOrder(split.count, from, children),
    [split.count, from, children]
  )
  const texts = React.useMemo(() => {
    if (unit === "text") return split.count > 0 ? [children] : []
    if (unit === "line") {
      return split.lines
        .filter((line) => line.words.length > 0)
        .map((line) => line.text)
    }
    const words = split.lines.flatMap((line) => line.words)
    if (unit === "word") return words.map((word) => word.text)
    return words.flatMap((word) => word.characters.map((part) => part.text))
  }, [children, split, unit])
  const steps = split.count === 0 ? 0 : Math.max(...order) + 1
  const stagger = getTextMotionStagger(unit, isTyping)
  return {
    isTyping,
    layers,
    unit,
    loops,
    split,
    order,
    texts,
    steps,
    stagger,
    lastIndex: order.lastIndexOf(steps - 1),
    span: getTextMotionSpan(steps, stagger, isTyping),
  }
}

type TextMotionPlan = ReturnType<typeof useTextMotionPlan>

type PieceMotion = {
  state: TextMotionState
  start: number
  steps: number
  stagger: number
  isTyping: boolean
  hasShimmer: boolean
  hasWave: boolean
  enterPose: TextMotionPose
  exitPose: TextMotionPose
  fontSize: number
  isFlip: boolean
  isMasked: boolean
}

function TextMotionPiece({
  text,
  step,
  isLast,
  motion: piece,
}: {
  text: string
  step: number
  isLast: boolean
  motion: PieceMotion
}) {
  const motion = useMotion("reveal")
  const { state, start, steps, stagger, isTyping } = piece
  const isAhead = state === "idle" || state === "playing"
  // 0 at the entrance pose, 1 at rest; then 0 to 1 toward the exit pose.
  const enter = useSharedValue(isAhead ? 0 : 1)
  const leave = useSharedValue(0)
  const shown = useSharedValue(isTyping && isAhead ? 0 : 1)
  const caret = useSharedValue(0)
  const blink = useSharedValue(0)
  const wave = useSharedValue(0)
  const glow = useSharedValue(0)
  const height = useSharedValue(0)
  const hasLoops =
    (piece.hasShimmer || piece.hasWave) && !motion.isReduced && !motion.isOff

  React.useEffect(() => {
    const now = { duration: 0, reduceMotion: NEVER_REDUCE }
    if (state === "idle") {
      enter.set(0)
      shown.set(isTyping ? 0 : 1)
      return
    }
    if (state === "playing") {
      const timing = getTextMotionPieceTiming({
        phase: isTyping ? "type" : "enter",
        step,
        stagger,
        start,
        duration: motion.enterMs,
      })
      if (isTyping) {
        // The caret sits before the piece for its step, then the piece shows.
        caret.set(
          withDelay(
            timing.delay,
            withSequence(
              withTiming(1, now),
              withDelay(timing.duration, withTiming(0, now))
            )
          )
        )
        shown.set(withDelay(timing.delay + timing.duration, withTiming(1, now)))
        return
      }
      enter.set(
        withDelay(
          timing.delay,
          withTiming(1, {
            duration: timing.duration,
            easing: motion.enterEasing,
            reduceMotion: NEVER_REDUCE,
          })
        )
      )
      return
    }
    if (state === "exit") {
      const timing = getTextMotionPieceTiming({
        phase: "exit",
        step,
        stagger,
        start: 0,
        duration: motion.exitMs,
      })
      leave.set(
        withDelay(
          timing.delay,
          withTiming(1, {
            duration: timing.duration,
            easing: motion.exitEasing,
            reduceMotion: NEVER_REDUCE,
          })
        )
      )
      return
    }
    enter.set(1)
    shown.set(1)
    caret.set(0)
    if (isTyping && isLast) {
      // The caret blinks after the last piece once typing is over.
      const half = (motion.enterMs * 1.5) / 2
      blink.set(1)
      if (half > 0) {
        blink.set(
          withRepeat(
            withSequence(
              withDelay(half, withTiming(0, now)),
              withDelay(half, withTiming(1, now))
            ),
            -1
          )
        )
      }
    }
    if (!hasLoops) return
    const beat = getTextMotionLoopTiming(step, steps, motion.enterMs * 3)
    const pulse = () =>
      withDelay(
        beat.offset,
        withRepeat(
          withSequence(
            withTiming(1, {
              duration: beat.toPeak,
              easing: motion.moveEasing,
              reduceMotion: NEVER_REDUCE,
            }),
            withTiming(0, {
              duration: beat.toRest,
              easing: motion.moveEasing,
              reduceMotion: NEVER_REDUCE,
            }),
            withTiming(0, { duration: beat.hold, reduceMotion: NEVER_REDUCE })
          ),
          -1
        )
      )
    if (piece.hasWave) wave.set(pulse())
    if (piece.hasShimmer) glow.set(pulse())
  }, [
    blink,
    caret,
    enter,
    glow,
    hasLoops,
    isLast,
    isTyping,
    leave,
    motion,
    piece.hasShimmer,
    piece.hasWave,
    shown,
    start,
    stagger,
    state,
    step,
    steps,
    wave,
  ])

  const { enterPose, exitPose, fontSize, isFlip } = piece
  const waveHeight = getTextMotionWaveHeight(fontSize)
  const depth = getTextMotionFlipDepth(fontSize)
  const pieceStyle = useAnimatedStyle(() => {
    const isLeaving = leave.value > 0
    const pose = isLeaving ? exitPose : enterPose
    const away = isLeaving ? leave.value : 1 - enter.value
    // The exit ends hidden, as the website's ends on visibility: hidden.
    const isGone = leave.value >= 1
    const opacity = (1 + (pose.opacity - 1) * away) * shown.value
    return {
      opacity: isGone ? 0 : opacity,
      transform: [
        ...(isFlip ? [{ perspective: depth.perspective }] : []),
        { translateX: pose.translateX * away },
        {
          translateY:
            pose.translateY * away +
            pose.mask * height.value * away +
            wave.value * waveHeight,
        },
        { scale: 1 + (pose.scale - 1) * away },
        { rotateX: `${pose.rotateX * away}deg` },
      ],
    }
  })
  const caretStyle = useAnimatedStyle(() => ({ opacity: caret.value }))
  const blinkStyle = useAnimatedStyle(() => ({ opacity: blink.value }))
  const glowStyle = useAnimatedStyle(() => ({ opacity: glow.value }))
  const caretWidth = getTextMotionCaretWidth(fontSize)
  const caretInset = fontSize * 0.1

  const body = (
    <Animated.View
      data-slot="text-motion-piece"
      className="max-w-full"
      data-step={String(step)}
      data-last={isLast ? "" : undefined}
      style={[
        pieceStyle,
        isFlip ? { transformOrigin: ["50%", "50%", depth.origin] } : null,
      ]}
    >
      <Text>{text}</Text>
      {piece.hasShimmer && (
        <Animated.View
          className="absolute inset-0"
          style={glowStyle}
          pointerEvents="none"
        >
          <Text className="cn-text-motion-highlight-text">{text}</Text>
        </Animated.View>
      )}
      {isTyping && (
        <Animated.View
          className="cn-text-motion-caret absolute left-0"
          style={[
            caretStyle,
            { top: caretInset, bottom: caretInset, width: caretWidth },
          ]}
        />
      )}
      {isTyping && isLast && state === "done" && (
        <Animated.View
          className="cn-text-motion-caret absolute"
          style={[
            blinkStyle,
            {
              top: caretInset,
              bottom: caretInset,
              right: caretWidth * -1.5,
              width: caretWidth,
            },
          ]}
        />
      )}
    </Animated.View>
  )

  if (!piece.isMasked) return body
  // The mask clips at the piece's own box, and the piece travels its height.
  return (
    <View
      className="overflow-hidden"
      onLayout={(event: LayoutChangeEvent) =>
        height.set(event.nativeEvent.layout.height)
      }
    >
      {body}
    </View>
  )
}

const MemoPiece = React.memo(TextMotionPiece)

type TextMotionPiecesProps = TextMotionBaseProps & {
  plan: TextMotionPlan
  state: TextMotionState
  /** Where a TextMotionGroup starts it, in piece durations. */
  start?: number
  /** Plays as one step of a TextMotionGroup's sequence. */
  isGrouped?: boolean
}

function TextMotionPieces({
  plan,
  children,
  state,
  start = 0,
  isGrouped = false,
  textClassName,
  className,
  ref,
  // Read through the plan.
  effect: _effect,
  loop: _loop,
  by: _by,
  from: _from,
  ...props
}: TextMotionPiecesProps & { ref?: React.Ref<ViewRef> }) {
  const motion = useMotion("reveal")
  const inherited = React.use(TextClassContext)
  const { fontSize } = useResolveClassNames(cn(inherited, textClassName))
  const bodySize = parseNumber(useCSSVariable("--type-base-size"), 14)
  const size = typeof fontSize === "number" ? fontSize : bodySize
  const { isTyping, layers, unit, loops, split, order, texts } = plan
  const isReduced = motion.isReduced

  const pieceMotion = React.useMemo<PieceMotion>(
    () => ({
      state,
      start,
      steps: Math.max(plan.steps, 1),
      stagger: plan.stagger,
      isTyping,
      hasShimmer: loops.includes("shimmer"),
      hasWave: loops.includes("wave"),
      enterPose: getTextMotionPose(layers, "enter", size, isReduced),
      exitPose: getTextMotionPose(layers, "exit", size, isReduced),
      fontSize: size,
      isFlip: layers.includes("flip") && !isReduced,
      isMasked: layers.includes("mask") && !isReduced,
    }),
    // `loops` is a new list each render; its names are the key.
    [
      state,
      start,
      plan.steps,
      plan.stagger,
      isTyping,
      loops.join(" "),
      layers,
      size,
      isReduced,
    ]
  )

  const starts = React.useMemo(
    () =>
      order.map(
        (step) => (start + step * plan.stagger) * Math.max(motion.enterMs, 0)
      ),
    [order, start, plan.stagger, motion.enterMs]
  )
  const scrambled = useScramble(
    texts,
    starts,
    motion.enterMs,
    state === "playing" &&
      layers.includes("scramble") &&
      !isReduced &&
      !motion.isOff
  )

  const renderPiece = (index: number) => (
    <MemoPiece
      key={index}
      text={scrambled?.[index] ?? texts[index]!}
      step={order[index]!}
      isLast={index === plan.lastIndex}
      motion={pieceMotion}
    />
  )

  let body: React.ReactNode = null
  if (unit === "text") {
    body = split.count > 0 ? renderPiece(0) : null
  } else if (unit === "line") {
    let pieceIndex = 0
    body = split.lines.map((line) =>
      line.words.length === 0 ? (
        <Text key={line.index}> </Text>
      ) : (
        <React.Fragment key={line.index}>
          {renderPiece(pieceIndex++)}
        </React.Fragment>
      )
    )
  } else {
    body = split.lines.map((line) => (
      <View key={line.index} className="flex-row flex-wrap">
        {line.words.length === 0 && <Text> </Text>}
        {line.words.map((word, position) => (
          <React.Fragment key={word.index}>
            {position > 0 && <Text> </Text>}
            {unit === "word" && renderPiece(word.index)}
            {unit === "character" && (
              <View
                data-slot="text-motion-word"
                className="max-w-full flex-row flex-wrap"
              >
                {word.characters.map((character) =>
                  renderPiece(character.index)
                )}
              </View>
            )}
          </React.Fragment>
        ))}
      </View>
    ))
  }

  return (
    <View
      ref={ref}
      data-slot="text-motion"
      accessible
      accessibilityRole="text"
      accessibilityLabel={children}
      collapsable={false}
      className={cn("cn-text-motion", className)}
      {...props}
    >
      <TextStyle className={textClassName}>
        <View
          data-slot="text-motion-pieces"
          data-state={state}
          data-grouped={isGrouped ? "" : undefined}
          data-by={unit}
          data-effect={isTyping ? "type" : layers.join(" ")}
          data-loop={loops.length > 0 ? loops.join(" ") : undefined}
          data-span={String(plan.span)}
          importantForAccessibility="no-hide-descendants"
          accessibilityElementsHidden
        >
          {isReduced || motion.isOff ? (
            state === "exit" ? null : (
              <Text>{children}</Text>
            )
          ) : (
            body
          )}
        </View>
      </TextStyle>
    </View>
  )
}

type TextMotionProps = TextMotionBaseProps & {
  ref?: React.Ref<ViewRef>
  /** When it plays: once in view, or as soon as it's on the screen. */
  trigger?: TextMotionTrigger
  /** Called once the last piece has landed. */
  onComplete?: () => void
}

function TextMotion({
  trigger = "view",
  onComplete,
  ref,
  ...props
}: TextMotionProps) {
  const group = React.use(TextMotionGroupContext)
  const id = React.useId()
  const innerRef = React.useRef<ViewRef>(null)
  const plan = useTextMotionPlan(props)
  const motion = useMotion("reveal")
  const [state, setState] = React.useState<TextMotionState>(
    trigger === "mount" && !group ? "playing" : "idle"
  )
  const play = React.useCallback(() => setState("playing"), [])
  const onCompleteRef = React.useRef(onComplete)
  React.useEffect(() => {
    onCompleteRef.current = onComplete
  })

  const composedRef = useComposedRefs(innerRef, ref)

  // A group times its texts in the order they render. Its callbacks are
  // stable, so a text leaves the sequence only when it unmounts.
  const register = group?.register
  const unregister = group?.unregister
  React.useLayoutEffect(() => {
    register?.(id, plan.span)
  }, [register, id, plan.span])
  React.useLayoutEffect(() => () => unregister?.(id), [unregister, id])

  useInViewOnce(
    innerRef,
    !group && trigger === "view" && state === "idle",
    play
  )

  React.useEffect(() => {
    if (group?.isPlaying) play()
  }, [group?.isPlaying, play])

  const start = group?.starts.get(id) ?? 0

  // Done once the last piece has landed.
  React.useEffect(() => {
    if (state !== "playing") return
    const timer = setTimeout(
      () => {
        setState("done")
        onCompleteRef.current?.()
      },
      motion.isReduced || motion.isOff
        ? 0
        : (start + plan.span) * motion.enterMs
    )
    return () => clearTimeout(timer)
  }, [state, start, plan.span, motion.enterMs, motion.isReduced, motion.isOff])

  return (
    <TextMotionPieces
      ref={composedRef}
      plan={plan}
      state={state}
      start={start}
      isGrouped={group !== null}
      {...props}
    />
  )
}

type TextMotionGroupProps = React.ComponentProps<typeof View> & {
  className?: string
  /** When the sequence plays: once in view, or as soon as it's on the screen. */
  trigger?: TextMotionTrigger
}

/**
 * Plays the Text Motions inside it in order, each starting as the one before
 * it lands, on one trigger.
 */
function TextMotionGroup({
  trigger = "view",
  className,
  children,
  ref,
  ...props
}: TextMotionGroupProps) {
  const innerRef = React.useRef<ViewRef>(null)
  const spans = React.useRef(new Map<string, number>())
  const [version, setVersion] = React.useState(0)
  const [isPlaying, setIsPlaying] = React.useState(false)
  const [isTimed, setIsTimed] = React.useState(false)
  const play = React.useCallback(() => setIsPlaying(true), [])

  const composedRef = useComposedRefs(innerRef, ref)

  const register = React.useCallback((id: string, span: number) => {
    if (spans.current.get(id) === span) return
    // A known id keeps its place in the sequence.
    spans.current.set(id, span)
    setVersion((value) => value + 1)
  }, [])
  const unregister = React.useCallback((id: string) => {
    if (spans.current.delete(id)) setVersion((value) => value + 1)
  }, [])

  // Children register before this runs, so the first timing is complete.
  React.useLayoutEffect(() => setIsTimed(true), [])

  React.useEffect(() => {
    if (isTimed && trigger === "mount") play()
  }, [isTimed, trigger, play])

  useInViewOnce(innerRef, isTimed && trigger === "view" && !isPlaying, play)

  const context = React.useMemo(() => {
    const ids = [...spans.current.keys()]
    const starts = getTextMotionStarts([...spans.current.values()])
    return {
      isPlaying,
      starts: new Map(ids.map((id, index) => [id, starts[index]!])),
      register,
      unregister,
    }
    // `version` changes whenever the spans do.
  }, [isPlaying, register, unregister, version])

  return (
    <TextMotionGroupContext value={context}>
      <View
        ref={composedRef}
        data-slot="text-motion-group"
        data-state={isPlaying ? "playing" : "idle"}
        collapsable={false}
        className={className}
        {...props}
      >
        {children}
      </View>
    </TextMotionGroupContext>
  )
}

type TextMotionRotateProps = Omit<TextMotionBaseProps, "children" | "loop"> & {
  /** The texts, shown in turn from the first. */
  texts: string[]
  /** How long each text stays, in milliseconds: reading time, not motion. */
  interval?: number
  /** When the first text plays: once in view, or as soon as it's on the screen. */
  trigger?: TextMotionTrigger
}

/**
 * Cycles through `texts` in place. The leaving text plays its effects out
 * while the next plays in; the box keeps the widest text's width, and it
 * holds still while a finger is on it.
 */
function TextMotionRotate({
  texts,
  interval = 2500,
  trigger = "view",
  effect,
  by = "character",
  from,
  textClassName,
  className,
  onTouchStart,
  onTouchEnd,
  onTouchCancel,
  ...props
}: TextMotionRotateProps) {
  const motion = useMotion("reveal")
  const isStatic = motion.isReduced || motion.isOff
  const [heights, setHeights] = React.useState<Record<string, number>>({})
  const [turn, setTurn] = React.useState(0)
  const [isPaused, setIsPaused] = React.useState(false)
  // The first text has to land, in view or in its group's turn, before the
  // texts start to cycle.
  const [hasLanded, setHasLanded] = React.useState(false)
  const land = React.useCallback(() => setHasLanded(true), [])

  React.useEffect(() => {
    if (isStatic || !hasLanded || isPaused || texts.length < 2) return
    const timer = setTimeout(() => setTurn((value) => value + 1), interval)
    return () => clearTimeout(timer)
  }, [turn, hasLanded, isPaused, isStatic, interval, texts.length])

  const textAt = (index: number) => texts[index % texts.length] ?? ""
  const shared = { effect, by, from, textClassName }
  const leaving = textAt(Math.max(turn - 1, 0))
  const leavingPlan = useTextMotionPlan({ children: leaving, effect, by, from })

  return (
    <View
      data-slot="text-motion-rotate"
      accessible
      accessibilityRole="text"
      accessibilityLabel={texts.join(", ")}
      className={cn("cn-text-motion-rotate", className)}
      onTouchStart={(event) => {
        setIsPaused(true)
        onTouchStart?.(event)
      }}
      onTouchEnd={(event) => {
        setIsPaused(false)
        onTouchEnd?.(event)
      }}
      onTouchCancel={(event) => {
        setIsPaused(false)
        onTouchCancel?.(event)
      }}
      {...props}
    >
      <TextStyle className={textClassName}>
        <View
          data-slot="text-motion-rotate-items"
          className="relative max-w-full"
          style={{
            minHeight: Math.max(0, ...texts.map((text) => heights[text] ?? 0)),
          }}
          importantForAccessibility="no-hide-descendants"
          accessibilityElementsHidden
        >
          {/* Each text measures its width here, unseen; the tallest wrapped alternative
                reserves the height across turns. */}
          {texts.map((text, index) => (
            <Text
              key={text}
              data-slot="text-motion-rotate-size"
              onTextLayout={({ nativeEvent }) => {
                const height = nativeEvent.lines.reduce(
                  (max, line) => Math.max(max, line.y + line.height),
                  0
                )
                setHeights((previous) =>
                  previous[text] === height
                    ? previous
                    : { ...previous, [text]: height }
                )
              }}
              className="opacity-0"
              style={index > 0 ? { height: 0 } : undefined}
            >
              {text}
            </Text>
          ))}
          {turn > 0 && (
            <TextMotionPieces
              key={`exit-${turn - 1}`}
              plan={leavingPlan}
              state="exit"
              className="absolute inset-x-0 top-0"
              {...shared}
            >
              {leaving}
            </TextMotionPieces>
          )}
          {turn === 0 ? (
            <TextMotion
              key="turn-0"
              trigger={trigger}
              onComplete={land}
              className="absolute inset-x-0 top-0"
              {...shared}
            >
              {textAt(0)}
            </TextMotion>
          ) : (
            // Later texts play as they arrive, outside any group's sequence.
            <TextMotionGroupContext value={null}>
              <TextMotion
                key={`turn-${turn}`}
                trigger="mount"
                className="absolute inset-x-0 top-0"
                {...shared}
              >
                {textAt(turn)}
              </TextMotion>
            </TextMotionGroupContext>
          )}
        </View>
      </TextStyle>
    </View>
  )
}

export { TextMotion, TextMotionGroup, TextMotionRotate }
export type {
  TextMotionBy,
  TextMotionEffect,
  TextMotionFrom,
  TextMotionLoop,
  TextMotionProps,
  TextMotionGroupProps,
  TextMotionRotateProps,
}
