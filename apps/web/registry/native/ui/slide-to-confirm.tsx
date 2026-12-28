import * as React from "react"
import { ArrowRightIcon, CheckIcon } from "@fabricator-ui/icons-react-native"
import { cva } from "class-variance-authority"
import { cn } from "cn"
import {
  type AccessibilityActionEvent,
  AccessibilityInfo,
  type LayoutChangeEvent,
  View,
} from "react-native"
import { Gesture, GestureDetector } from "react-native-gesture-handler"
import Animated, {
  cancelAnimation,
  Easing,
  ReduceMotion,
  runOnJS,
  useAnimatedReaction,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSpring,
  withTiming,
} from "react-native-reanimated"
import Svg, { Circle } from "react-native-svg"
import { useCSSVariable, useResolveClassNames } from "uniwind"

import {
  getSlideProgress,
  shouldConfirmSlide,
} from "@/registry/fabricator/shared/lib/slide-to-confirm-model"
import { useFeedback } from "@/registry/native/lib/feedback"
import { useMotion, useMotionSprings } from "@/registry/native/lib/motion"
import { parseNumber } from "@/registry/native/lib/motion-tokens"
import { Text, TextStyle } from "@/registry/native/ui/text"

// Slide to Confirm: a track whose thumb you drag to the end to commit, for an
// action a stray tap shouldn't set off (send a payment, end a call). The thumb
// follows the finger and gives like rubber past either end; the ink it leaves
// turns the label over as it passes. Past most of the way the arrow nudges
// forward, and letting go confirms; short of that it springs back. While
// onConfirm's promise runs the thumb spins, then the track turns the success
// colour with a check. A screen reader's activate confirms.

type SlidePhase = "idle" | "dragging" | "confirming" | "confirmed"

// The track's inset around the thumb, so their curves stay concentric.
const INSET = 4
// A horizontal drag takes the thumb; a vertical one stays the page's scroll.
const ACTIVE_OFFSET = 4
const FAIL_OFFSET = 12
// The spinner's arc: 14 of the circle's 57 units, once round per turn.
const SPIN_MS = 800

const ACCESSIBILITY_ACTIONS = [{ name: "activate" }]

// Resolved for the spinner's stroke colours: an SVG part takes no class.
const slideToConfirmSpinnerTrackVariants = cva(
  "cn-slide-to-confirm-spinner-track"
)
const slideToConfirmSpinnerArcVariants = cva("cn-slide-to-confirm-spinner-arc")

function isPromise(value: unknown): value is Promise<unknown> {
  return value instanceof Promise
}

function clamp(value: number) {
  "worklet"
  return Math.min(Math.max(value, 0), 1)
}

/** A label rises in out of nothing whenever it changes. */
function SlideToConfirmRise({ children }: { children: React.ReactNode }) {
  const motion = useMotion("move")
  const shown = useSharedValue(motion.isOff ? 1 : 0)
  React.useEffect(() => {
    shown.set(
      withTiming(1, {
        duration: motion.enterMs,
        easing: motion.enterEasing,
        reduceMotion: ReduceMotion.Never,
      })
    )
  }, [motion.enterEasing, motion.enterMs, shown])
  const rise = motion.isReduced ? 0 : 8
  const style = useAnimatedStyle(() => ({
    opacity: shown.value,
    transform: [{ translateY: (1 - shown.value) * rise }],
  }))
  return <Animated.View style={style}>{children}</Animated.View>
}

function SlideToConfirmSpinner({ isSpinning }: { isSpinning: boolean }) {
  const track = useResolveClassNames(slideToConfirmSpinnerTrackVariants())
  const arc = useResolveClassNames(slideToConfirmSpinnerArcVariants())
  const size = parseNumber(useCSSVariable("--density-icon-16"), 16)
  const motion = useMotion("feedback")
  const turn = useSharedValue(0)
  const shown = useSharedValue(0)
  React.useEffect(() => {
    shown.set(
      withTiming(isSpinning ? 1 : 0, {
        duration: motion.enterMs,
        easing: motion.feedbackEasing,
        reduceMotion: ReduceMotion.Never,
      })
    )
    if (!isSpinning || motion.isLoaderOff) {
      cancelAnimation(turn)
      return
    }
    turn.set(0)
    turn.set(
      withRepeat(
        withTiming(1, {
          duration: SPIN_MS,
          easing: Easing.linear,
          reduceMotion: ReduceMotion.Never,
        }),
        -1,
        false,
        undefined,
        ReduceMotion.Never
      )
    )
  }, [isSpinning, motion, shown, turn])
  const style = useAnimatedStyle(() => ({
    opacity: shown.value,
    transform: [{ rotate: `${turn.value * 360}deg` }],
  }))
  return (
    <Animated.View
      pointerEvents="none"
      className="cn-slide-to-confirm-spinner absolute"
      style={[{ width: size, height: size }, style]}
    >
      <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
        <Circle
          cx={12}
          cy={12}
          r={9}
          strokeWidth={2.5}
          stroke={typeof track.color === "string" ? track.color : undefined}
        />
        <Circle
          cx={12}
          cy={12}
          r={9}
          strokeWidth={2.5}
          strokeLinecap="round"
          strokeDasharray={[14, 43]}
          stroke={typeof arc.color === "string" ? arc.color : undefined}
        />
      </Svg>
    </Animated.View>
  )
}

function SlideToConfirm({
  className,
  children,
  confirmingLabel = "Confirming",
  confirmedLabel = "Done",
  onConfirm,
  disabled,
  accessibilityLabel,
  onLayout,
  onAccessibilityAction,
  ...props
}: Omit<React.ComponentProps<typeof View>, "children"> & {
  className?: string
  disabled?: boolean
  /** What sliding does, shown on the track. */
  children: React.ReactNode
  /** Shown while onConfirm's promise runs. */
  confirmingLabel?: React.ReactNode
  /** Shown once confirmed. */
  confirmedLabel?: React.ReactNode
  /** Runs on confirm; return a promise to show the confirming state. */
  onConfirm?: () => unknown
}) {
  const [phase, setPhase] = React.useState<SlidePhase>("idle")
  const [isArmed, setIsArmed] = React.useState(false)
  const feedback = useFeedback()
  const { springs, isReduced } = useMotionSprings()
  const settle = springs ? { ...springs.settle, mass: 1 } : null
  const pop = springs ? { ...springs.pop, mass: 1 } : null
  const motion = useMotion("feedback")

  const height = parseNumber(useCSSVariable("--density-48"), 48)
  const thumbSize = height - INSET * 2
  const width = useSharedValue(0)
  const progress = useSharedValue(0)
  const isDragging = useSharedValue(false)
  // Done, the ink turns the success colour and the check pops in.
  const done = useSharedValue(0)
  // Confirming and done, the ink fills the whole track.
  const full = useSharedValue(0)

  const isLocked =
    Boolean(disabled) || phase === "confirming" || phase === "confirmed"

  const springTo = React.useCallback(
    (target: number) => {
      "worklet"
      progress.value = settle ? withSpring(target, settle) : target
    },
    [progress, settle]
  )

  React.useEffect(() => {
    const isDone = phase === "confirmed" ? 1 : 0
    done.set(pop ? withSpring(isDone, pop) : isDone)
    const isFull = phase === "confirming" || phase === "confirmed" ? 1 : 0
    full.set(settle ? withSpring(isFull, settle) : isFull)
  }, [done, full, phase, pop, settle])

  const confirm = () => {
    springTo(1)
    setIsArmed(false)
    const result = onConfirm?.()
    if (!isPromise(result)) {
      setPhase("confirmed")
      AccessibilityInfo.announceForAccessibility(
        typeof confirmedLabel === "string" ? confirmedLabel : "Confirmed"
      )
      return
    }
    setPhase("confirming")
    if (typeof confirmingLabel === "string") {
      AccessibilityInfo.announceForAccessibility(confirmingLabel)
    }
    result.then(
      () => {
        setPhase("confirmed")
        if (typeof confirmedLabel === "string") {
          AccessibilityInfo.announceForAccessibility(confirmedLabel)
        }
      },
      () => {
        setPhase("idle")
        springTo(0)
      }
    )
  }

  const startDrag = () => {
    setPhase("dragging")
    feedback("grab")
  }

  const endDrag = (shouldConfirm: boolean) => {
    if (shouldConfirm) {
      confirm()
      return
    }
    setPhase("idle")
    setIsArmed(false)
  }

  const arm = (next: boolean) => {
    setIsArmed(next)
    if (next) feedback("notch")
  }

  // Past most of the way, letting go would confirm: the arrow nudges.
  useAnimatedReaction(
    () => isDragging.value && shouldConfirmSlide(progress.value),
    (next, previous) => {
      if (previous === null || next === previous) return
      runOnJS(arm)(next)
    }
  )

  const pan = Gesture.Pan()
    .enabled(!isLocked)
    .activeOffsetX([-ACTIVE_OFFSET, ACTIVE_OFFSET])
    .failOffsetY([-FAIL_OFFSET, FAIL_OFFSET])
    .onStart(() => {
      isDragging.value = true
      cancelAnimation(progress)
      runOnJS(startDrag)()
    })
    .onUpdate((event) => {
      const travel = width.value - thumbSize - INSET * 2
      progress.value = getSlideProgress(event.translationX, travel)
    })
    .onFinalize((_, success) => {
      if (!isDragging.value) return
      isDragging.value = false
      const shouldConfirm = success && shouldConfirmSlide(progress.value)
      if (!shouldConfirm) springTo(0)
      runOnJS(endDrag)(shouldConfirm)
    })

  const travelOf = (trackWidth: number) => {
    "worklet"
    return Math.max(trackWidth - thumbSize - INSET * 2, 0)
  }

  const labelStyle = useAnimatedStyle(() => ({
    opacity: clamp(1 - progress.value * 1.4),
  }))
  // The ink reaches past the thumb by the inset, so its rounded end wraps the
  // thumb concentrically; confirming, it fills the track.
  const inkStyle = useAnimatedStyle(() => {
    const reach = progress.value * travelOf(width.value) + thumbSize + INSET * 2
    return {
      opacity: clamp(progress.value * 12),
      width: reach + (width.value - reach) * clamp(full.value),
    }
  })
  const inkLabelStyle = useAnimatedStyle(() => ({ width: width.value }))
  const successStyle = useAnimatedStyle(() => ({ opacity: clamp(done.value) }))
  const thumbStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: progress.value * travelOf(width.value) }],
  }))
  const arrowStyle = useAnimatedStyle(() => {
    const isWorking = full.value
    return {
      opacity: 1 - clamp(isWorking),
      transform: [{ translateX: isReduced ? 0 : isWorking * 6 }],
    }
  })
  const nudge = useSharedValue(0)
  React.useEffect(() => {
    nudge.set(
      withTiming(isArmed && !isReduced ? 2 : 0, {
        duration: motion.enterMs,
        easing: motion.enterEasing,
      })
    )
  }, [isArmed, isReduced, motion.enterEasing, motion.enterMs, nudge])
  const nudgeStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: nudge.value }],
  }))
  const checkStyle = useAnimatedStyle(() => ({
    opacity: clamp(done.value),
    transform: [{ scale: isReduced ? 1 : 0.5 + 0.5 * done.value }],
  }))

  const isWorking = phase === "confirming" || phase === "confirmed"
  const inkLabel =
    phase === "confirming"
      ? confirmingLabel
      : phase === "confirmed"
        ? confirmedLabel
        : children
  const label =
    accessibilityLabel ?? (typeof children === "string" ? children : undefined)

  return (
    <View
      data-slot="slide-to-confirm"
      data-state={phase}
      data-armed={isArmed}
      data-disabled={Boolean(disabled)}
      accessible
      role="button"
      accessibilityLabel={label}
      accessibilityHint="Slide to the end, or double tap, to confirm"
      accessibilityState={{ disabled: isLocked, busy: phase === "confirming" }}
      accessibilityActions={ACCESSIBILITY_ACTIONS}
      onAccessibilityAction={(event: AccessibilityActionEvent) => {
        onAccessibilityAction?.(event)
        if (event.nativeEvent.actionName !== "activate" || isLocked) return
        confirm()
      }}
      className={cn(
        "cn-slide-to-confirm relative flex-row items-center overflow-hidden",
        className
      )}
      onLayout={(event: LayoutChangeEvent) => {
        width.set(event.nativeEvent.layout.width)
        onLayout?.(event)
      }}
      {...props}
    >
      <View
        pointerEvents="none"
        className="cn-slide-to-confirm-ring absolute inset-0"
      />
      <Animated.View
        data-slot="slide-to-confirm-label"
        pointerEvents="none"
        className="cn-slide-to-confirm-label absolute inset-0 items-center justify-center"
        style={[{ paddingStart: thumbSize / 2 }, labelStyle]}
      >
        <Text numberOfLines={1} className="cn-slide-to-confirm-label-text">
          {children}
        </Text>
      </Animated.View>
      <Animated.View
        data-slot="slide-to-confirm-ink"
        pointerEvents="none"
        className="cn-slide-to-confirm-ink absolute start-0 top-0 bottom-0 overflow-hidden"
        style={inkStyle}
      >
        <Animated.View
          className="cn-slide-to-confirm-ink-success absolute inset-0"
          style={successStyle}
        />
        <Animated.View
          className="cn-slide-to-confirm-ink-label absolute start-0 top-0 bottom-0 items-center justify-center"
          style={[
            isWorking
              ? { paddingEnd: thumbSize / 2 }
              : { paddingStart: thumbSize / 2 },
            inkLabelStyle,
          ]}
        >
          <SlideToConfirmRise key={phase === "dragging" ? "idle" : phase}>
            <Text
              numberOfLines={1}
              data-state={phase}
              className="cn-slide-to-confirm-ink-label-text"
            >
              {inkLabel}
            </Text>
          </SlideToConfirmRise>
        </Animated.View>
      </Animated.View>
      <GestureDetector gesture={pan}>
        <Animated.View
          data-slot="slide-to-confirm-thumb"
          className="cn-slide-to-confirm-thumb z-10 shrink-0 items-center justify-center"
          style={[{ width: thumbSize, height: thumbSize }, thumbStyle]}
        >
          <TextStyle className="cn-slide-to-confirm-thumb-text">
            <Animated.View
              className="cn-slide-to-confirm-arrow absolute inset-0 items-center justify-center"
              style={arrowStyle}
            >
              <Animated.View style={nudgeStyle}>
                <ArrowRightIcon />
              </Animated.View>
            </Animated.View>
          </TextStyle>
          <SlideToConfirmSpinner isSpinning={phase === "confirming"} />
          <TextStyle className="cn-slide-to-confirm-check-text">
            <Animated.View
              className="cn-slide-to-confirm-check absolute inset-0 items-center justify-center"
              style={checkStyle}
            >
              <CheckIcon strokeWidth={2.5} />
            </Animated.View>
          </TextStyle>
        </Animated.View>
      </GestureDetector>
    </View>
  )
}

export { SlideToConfirm }
