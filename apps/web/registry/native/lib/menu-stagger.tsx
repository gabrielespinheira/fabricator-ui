// A menu's rows coming in as it opens, one top-to-bottom sequence across its
// groups, labels and rules, like the website's motion-stagger
// (menu-stagger-model holds the order and timing both share).
//
// Rows register with the nearest MenuStaggerScope in their layout effects,
// which React runs in tree order, children before their parent, so when the
// scope's own effect runs every row is there, in reading order, before the
// first frame. Each row fades and drops in on the fade spring. An inline
// submenu is its own scope and plays its rows each time it opens.
import * as React from "react"
import type { StyleProp, ViewProps, ViewStyle } from "react-native"
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from "react-native-reanimated"
import { useCSSVariable } from "uniwind"

import {
  getStaggerDelay,
  getStaggerOrder,
  type StaggerKind,
} from "@/registry/fabricator/shared/lib/menu-stagger-model"
import { useMotionSprings } from "@/registry/native/lib/motion"
import { parseNumber } from "@/registry/native/lib/motion-tokens"

// The website drops each row by one spacing step, calc(var(--spacing) * -1).
const DROP = 4

type StaggerEntry = { kind: StaggerKind; play: (delay: number) => void }
type StaggerScope = { register: (entry: StaggerEntry) => () => void }

const MenuStaggerContext = React.createContext<StaggerScope | null>(null)

function MenuStaggerScope({
  isOpen = true,
  children,
}: {
  /** An inline submenu passes its open state, so its rows play as it opens. */
  isOpen?: boolean
  children?: React.ReactNode
}) {
  const [stagger, scale] = useCSSVariable([
    "--motion-stagger",
    "--motion-scale",
  ])
  const step = parseNumber(stagger, 0) * parseNumber(scale, 1)
  const entries = React.useRef<StaggerEntry[]>([])
  const isPlaying = React.useRef(false)
  const scope = React.useMemo<StaggerScope>(
    () => ({
      register(entry) {
        entries.current.push(entry)
        // A row that mounts into an open menu comes in at once.
        if (isPlaying.current) entry.play(0)
        return () => {
          entries.current = entries.current.filter((other) => other !== entry)
        }
      },
    }),
    []
  )
  React.useLayoutEffect(() => {
    if (!isOpen) return
    isPlaying.current = true
    const list = entries.current
    const { indices, count } = getStaggerOrder(list.map((entry) => entry.kind))
    list.forEach((entry, index) =>
      entry.play(getStaggerDelay(indices[index]!, count, step))
    )
    return () => {
      isPlaying.current = false
    }
  }, [isOpen, step])
  return <MenuStaggerContext value={scope}>{children}</MenuStaggerContext>
}

/** A row of a menu, or a rule between its groups, in the menu's sequence. */
function MenuStaggerView({
  kind = "row",
  style,
  ...props
}: ViewProps & { kind?: StaggerKind; style?: StyleProp<ViewStyle> }) {
  const scope = React.use(MenuStaggerContext)
  const { isReduced, springs } = useMotionSprings()
  const isStill = !scope || isReduced || !springs
  const progress = useSharedValue(isStill ? 1 : 0)
  // Read when the row plays, so a new speed doesn't register it again and
  // move it to the end of the sequence.
  const fade = React.useRef(springs?.fade)
  React.useLayoutEffect(() => {
    fade.current = springs?.fade
  })
  React.useLayoutEffect(() => {
    if (isStill || !scope) {
      progress.set(1)
      return
    }
    return scope.register({
      kind,
      play: (delay) => {
        const spring = fade.current
        if (!spring) return progress.set(1)
        progress.set(
          withSequence(
            withTiming(0, { duration: 0 }),
            withDelay(delay, withSpring(1, { ...spring, mass: 1 }))
          )
        )
      },
    })
  }, [isStill, kind, progress, scope])
  const animatedStyle = useAnimatedStyle(() => ({
    opacity: Math.min(Math.max(progress.value, 0), 1),
    transform: [{ translateY: (progress.value - 1) * DROP }],
  }))
  return <Animated.View style={[style, animatedStyle]} {...props} />
}

export { MenuStaggerScope, MenuStaggerView }
