import * as React from "react"
import { cva } from "class-variance-authority"
import { cn } from "cn"
import {
  TextInput,
  type TextInputProps,
  type TextStyle,
  View,
  type ViewProps,
} from "react-native"
import Animated, {
  type FrameInfo,
  makeMutable,
  runOnJS,
  type SharedValue,
  useAnimatedProps,
  useAnimatedStyle,
  useFrameCallback,
  useSharedValue,
} from "react-native-reanimated"
import Svg, { G, Path } from "react-native-svg"
import { useResolveClassNames } from "uniwind"

import {
  type ChartActive,
  type ChartConfig,
  type ChartDatum,
  type ChartPaint,
} from "@/registry/fabricator/shared/lib/chart-model"
import {
  burstGrains,
  createGrainMotion,
  createParticleFrameBuffer,
  getGrainCommand,
  getGrainShape,
  getParticleBarAt,
  getParticleCounts,
  getParticleGrainPath,
  getParticleLayout,
  getParticleParts,
  getParticleReadout,
  getParticleTable,
  getParticleTransition,
  getParticleValueAt,
  type GrainMotion,
  type GrainShape,
  isGrainMotionAtRest,
  packParticleFlights,
  type ParticleBar,
  type ParticleFrameBuffer,
  type ParticleGrain,
  type ParticleLayout,
  type ParticlePour,
  readPackedParticleFrame,
  stepGrainMotion,
} from "@/registry/fabricator/shared/lib/chart-particle-model"
import { useMotion } from "@/registry/native/lib/motion"
import {
  ChartDataTable,
  ChartEmpty,
  ChartInspector,
  getChartColor,
  useChartColors,
  useChartSize,
} from "@/registry/native/ui/chart-kit"
import { Text } from "@/registry/native/ui/text"

// A bar chart of sand, from the website's model and at its grain size: each
// bar a glass of grains with a mounded top. Grains pour in once the plot has
// a size and fly between piles when the data changes, the values counting
// with them; a finger on a pile bursts its top.
//
// The website paints every grain on a canvas each frame. React Native has
// no canvas, and react-native-svg rasterises on the CPU, so the work is
// split by how often it changes:
// - A frame callback on the UI thread plays the transition from packed
//   numbers. React never renders per frame.
// - Each glass is one path built once, its grains drawn as octagons (round
//   at a grain's size, and far cheaper to parse and fill than arcs). React
//   renders the empty glass whole and the settled sand as a slice of it, in
//   an SVG per bar, and redraws the sand only when its surface crosses a
//   chunk of grains.
// - The surface (up to a chunk or two), burst grains and grains in the air
//   are small paths the frame callback writes through shared values, each
//   glass's in an SVG of its own. Reanimated sends those again on every
//   React commit, so the big slices stay out of them.
// - Values count from strings formatted when the data changes, set from the
//   UI thread, and are plain text again at rest.

// Read as styles: the empty glass and the values, drawn outside `Text`.
const trackStyle = cva("cn-particle-chart-track")
const valueStyle = cva("cn-particle-chart-value")

type ParticleChartProps<TDatum extends ChartDatum> = {
  data: readonly TDatum[]
  nameKey?: keyof TDatum & string
  valueKey?: keyof TDatum & string
  max?: number
  config?: ChartConfig
  label: string
  grain?: ParticleGrain
  pour?: ParticlePour
  track?: boolean
  values?: boolean
  interactive?: boolean
  formatValue?: (value: number, key: string) => string
  animate?: boolean
  loading?: boolean
  empty?: React.ReactNode
  onActiveChange?: (active: ChartActive<TDatum> | null) => void
} & Omit<ViewProps, "children">

const AnimatedPath = Animated.createAnimatedComponent(Path)
const AnimatedTextInput = Animated.createAnimatedComponent(TextInput)

const NO_CONFIG: ChartConfig = {}
/** Points between grain centres: the website's pixels. */
const GRAIN_SPACING = 3
/** How long a pour and a transfer take, in reveal roles. */
const POUR_REVEALS = 1.8
const TRANSFER_REVEALS = 1.5
const DIMMED = 0.4
/** Grains per step of the settled sand; the surface spans one or two. */
const CHUNK = 96
/** Opacity steps for grains lifting away, as the website fades them. */
const FADE_STEPS = 4
/** Moving paths per bar: the pile's surface and grains a burst threw. */
const BAR_PATHS = 2
/** Frames the surface keeps covering a slice React has just replaced. */
const HOLD_FRAMES = 3
/** The longest step the clock takes in one frame: two frames at 60fps. */
const MAX_FRAME_MS = 34
/** Frames between resends of counting values; see where they're sent. */
const TEXT_REFRESH = 12
/** Frames between asks for React to redraw the settled sand, while it moves. */
const ASK_EVERY = 3
/**
 * Grains in the air worth drawing at once. A pour into a tall chart can hold
 * thousands aloft, each a path to send and parse every frame; past this the
 * pour draws a steady share of them.
 */
const FLYING_BUDGET = 1200
/** About how many of a run's flights are in the air at its busiest. */
const IN_AIR_SHARE = 0.67

/** What the UI thread draws from, sent once per layout. */
type Geometry = {
  key: string
  capacity: number[]
  glass: string[]
  /** Where each grain starts in its glass's path, per bar. */
  offsets: number[][]
  slots: number[][]
  crest: number[][]
  /** The top grains a press bursts, per bar. */
  layer: number[]
  /** The colour group each bar's grains are drawn in. */
  colorOf: number[]
  shape: GrainShape
  /** The plot, and the cell flying grains are thinned to. */
  width: number
  height: number
  cell: number
}

/** A transition, sent once per change of data. */
type Run = {
  id: number
  key: string
  flights: number[]
  from: number[]
  to: number[]
  /** Milliseconds; 0 draws the end at once. */
  duration: number
  /** The share of grains in the air drawn. */
  keep: number
  /** Each bar's readout per count, from `readoutFrom`. */
  readouts: string[][]
  readoutFrom: number[]
}

/** The slices React draws for each glass, as it last rendered them. */
type Bodies = { key: string; pile: number[] }

/** How far the UI thread has played a run. */
type Clock = { run: number; progress: number }

/** The frame loop's own state, kept on the UI thread. */
type FrameState = {
  key: string
  runId: number
  /** Milliseconds played, a frame at a time. */
  played: number
  burst: number
  buffer: ParticleFrameBuffer
  /** The slice each moving path last showed, so unchanged ones aren't resent. */
  slices: number[]
  motions: (GrainMotion | null)[]
  /** The lowest grain a burst moved, per bar, or -1 while it rests. */
  moving: number[]
  flyingDrawn: boolean[]
  crests: number[]
  texts: string[]
  /** Toggles each frame a count plays; see where texts are sent. */
  textFlip: boolean
  textFrames: number
  textPending: boolean
  /** Which frame drew a flying grain in each cell, per colour. */
  stamps: Uint32Array | null
  frame: number
  /** The pile last asked of React, per bar, and frames since asking. */
  pileAsked: number[]
  askFrames: number
  /** The pile slice React drew before its latest, covered for a few frames. */
  pileSeen: number[]
  pileHeld: number[]
  holdFrames: number[]
}

type BurstRequest = { nonce: number; bar: number }

function getLayoutKey(layout: ParticleLayout) {
  return `${layout.size.width}x${layout.size.height}:${layout.bars
    .map((bar) => `${bar.id}/${bar.capacity}`)
    .join(",")}`
}

function getPaintKey(paint: ChartPaint) {
  return "token" in paint ? `token:${paint.token}` : `value:${paint.value}`
}

function readColor(value: unknown) {
  return typeof value === "string" ? value : undefined
}

/** The colour groups: bars that share a paint share their flying grains. */
function getColorGroups(bars: readonly ParticleBar[]) {
  const groups: ChartPaint[] = []
  const keys: string[] = []
  const colorOf = bars.map((bar) => {
    const key = getPaintKey(bar.paint)
    const found = keys.indexOf(key)
    if (found >= 0) return found
    keys.push(key)
    groups.push(bar.paint)
    return groups.length - 1
  })
  return { groups, colorOf }
}

/** A path the frame callback writes: it changes without a React render. */
function MovingPath({
  path,
  fill,
  opacity,
}: {
  path: SharedValue<string>
  fill: string | undefined
  opacity?: number
}) {
  const animatedProps = useAnimatedProps(() => ({ d: path.value }))
  return (
    <AnimatedPath animatedProps={animatedProps} fill={fill} opacity={opacity} />
  )
}

const MemoMovingPath = React.memo(MovingPath)

type BodySetter = (pile: number) => void

/**
 * A glass's settled sand over its whole empty glass, in an SVG of its own
 * so it redraws only when the sand changes, which the frame callback asks
 * for a chunk at a time. The sand is opaque, so the glass is drawn whole
 * beneath it, as the website's canvas shows it, and never changes.
 */
function GlassBody({
  index,
  initialPile,
  glass,
  capacity,
  bar,
  spacing,
  height,
  fill,
  trackColor,
  track,
  isDimmed,
  setters,
  bodies,
}: {
  index: number
  /** The sand it mounts with: none before a pour, else the whole pile. */
  initialPile: number
  glass: { d: string; offsets: Uint32Array }
  capacity: number
  bar: ParticleBar
  spacing: number
  height: number
  fill: string
  trackColor: string | undefined
  track: boolean
  isDimmed: boolean
  setters: React.RefObject<BodySetter[]>
  bodies: SharedValue<Bodies | null>
}) {
  const [body, setBody] = React.useState(initialPile)
  React.useEffect(() => {
    const list = setters.current
    list[index] = setBody
    return () => {
      if (list[index] === setBody) delete list[index]
    }
  }, [index, setters])
  // Tell the frame callback what is drawn now, so the surface starts there.
  const isMounted = React.useRef(false)
  React.useEffect(() => {
    if (!isMounted.current) {
      isMounted.current = true
      return
    }
    const pile = body
    bodies.modify((value) => {
      "worklet"
      if (value) value.pile[index] = pile
      return value
    })
  }, [body, bodies, index])

  const pile = Math.min(capacity, body)
  const left = Math.floor(bar.x - spacing)
  const width = Math.ceil(bar.width + spacing * 2)
  return (
    <Svg
      data-slot="particle-chart-bar"
      width={width}
      height={height}
      viewBox={`${left} 0 ${width} ${height}`}
      pointerEvents="none"
      importantForAccessibility="no-hide-descendants"
      style={{
        position: "absolute",
        left,
        top: 0,
        opacity: isDimmed ? DIMMED : 1,
      }}
    >
      {track && <Path d={glass.d} fill={trackColor} />}
      {pile > 0 && (
        <Path d={glass.d.slice(0, glass.offsets[pile])} fill={fill} />
      )}
    </Svg>
  )
}

const MemoGlassBody = React.memo(GlassBody)

/**
 * A value riding its pile's crest, moved on the UI thread. While it counts,
 * a read-only field shows what the frame callback sets; at rest it's text
 * React renders, which no commit can clear.
 */
function ParticleValue({
  index,
  crests,
  texts,
  fallback,
  left,
  width,
  isDimmed,
  textStyle,
  lineHeight,
  text,
  countFrom,
}: {
  index: number
  crests: SharedValue<number[]>
  texts: SharedValue<string[]>
  fallback: number
  left: number
  width: number
  isDimmed: boolean
  textStyle: TextStyle
  lineHeight: number
  /** The value at rest. */
  text: string
  /** Where the count starts, or null at rest. */
  countFrom: string | null
}) {
  const style = useAnimatedStyle(() => ({
    transform: [
      { translateY: (crests.value[index] ?? fallback) - 4 - lineHeight },
    ],
  }))
  const animatedProps = useAnimatedProps(
    () => ({ text: texts.value[index] ?? "" }) as Partial<TextInputProps>
  )
  return (
    <Animated.View
      data-slot="particle-chart-value"
      data-dimmed={isDimmed}
      pointerEvents="none"
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      style={[
        {
          position: "absolute",
          left,
          top: 0,
          width,
          height: lineHeight,
          opacity: isDimmed ? DIMMED : 1,
        },
        style,
      ]}
    >
      {countFrom === null ? (
        <Text
          numberOfLines={1}
          allowFontScaling={false}
          style={[textStyle, { width, lineHeight, textAlign: "center" }]}
        >
          {text}
        </Text>
      ) : (
        <AnimatedTextInput
          editable={false}
          caretHidden
          contextMenuHidden
          scrollEnabled={false}
          defaultValue={countFrom}
          allowFontScaling={false}
          style={[
            textStyle,
            {
              width,
              height: lineHeight,
              lineHeight,
              margin: 0,
              padding: 0,
              textAlign: "center",
            },
          ]}
          animatedProps={animatedProps}
        />
      )}
    </Animated.View>
  )
}

/** Sets a moving path to a slice of its glass, unless it already shows it. */
function showSlice(
  state: FrameState,
  paths: SharedValue<string>[],
  path: number,
  glass: string,
  offsets: number[],
  start: number,
  end: number
) {
  "worklet"
  const key = end > start ? start * 1048576 + end : 0
  if (state.slices[path] === key) return
  state.slices[path] = key
  const target = paths[path]
  if (!target) return
  target.value =
    end > start ? glass.slice(offsets[start] ?? 0, offsets[end] ?? 0) : ""
}

function createFrameState(geometry: Geometry, paths: number): FrameState {
  "worklet"
  const bars = geometry.capacity.length
  const slices: number[] = []
  for (let index = 0; index < paths; index++) slices.push(-1)
  const perBar = (value: number) => {
    const list: number[] = []
    for (let index = 0; index < bars; index++) list.push(value)
    return list
  }
  const motions: (GrainMotion | null)[] = []
  for (let index = 0; index < bars; index++) motions.push(null)
  return {
    key: geometry.key,
    runId: -1,
    played: 0,
    burst: 0,
    buffer: createParticleFrameBuffer(),
    slices,
    motions,
    moving: perBar(-1),
    // Every flying path starts drawn, so a reset clears what a resized
    // chart left in the air.
    flyingDrawn: slices.map(() => true),
    crests: [],
    texts: [],
    textFlip: false,
    textFrames: 0,
    textPending: false,
    stamps: null,
    frame: 0,
    pileAsked: perBar(-1),
    askFrames: 0,
    pileSeen: perBar(0),
    pileHeld: perBar(0),
    holdFrames: perBar(0),
  }
}

/** Each bar's readout at every count its pile passes through in a run. */
function getRunReadouts({
  bars,
  from,
  to,
  fromValues,
  formatValue,
}: {
  bars: readonly ParticleBar[]
  from: readonly number[]
  to: readonly number[]
  fromValues: readonly number[]
  formatValue?: (value: number, key: string) => string
}) {
  const readoutFrom: number[] = []
  const readouts = bars.map((bar, index) => {
    const start = from[index] ?? 0
    const end = to[index] ?? 0
    const low = Math.min(start, end)
    readoutFrom.push(low)
    if (bar.value === null) return [getParticleReadout(bar, null, formatValue)]
    const value = bar.value
    return Array.from({ length: Math.abs(end - start) + 1 }, (_, step) =>
      getParticleReadout(
        bar,
        getParticleValueAt({
          from: fromValues[index] ?? 0,
          to: value,
          fromCount: start,
          toCount: end,
          count: low + step,
        }),
        formatValue
      )
    )
  })
  return { readouts, readoutFrom }
}

function ParticleChart<TDatum extends ChartDatum>({
  data,
  nameKey = "name",
  valueKey = "value",
  max,
  config = NO_CONFIG,
  label,
  grain = "circle",
  pour = "stream",
  track = true,
  values = true,
  interactive = true,
  formatValue,
  animate = true,
  loading = false,
  empty,
  onActiveChange,
  className,
  ...props
}: ParticleChartProps<TDatum>) {
  const { onLayout, size, fontSize, fontScale } = useChartSize()
  const [active, setActive] = React.useState<number | null>(null)
  const trackColor = readColor(useResolveClassNames(trackStyle()).color)
  const value = useResolveClassNames(valueStyle())
  // Scaled here, since the field that shows them doesn't scale itself.
  const valueFontSize =
    (typeof value.fontSize === "number" ? value.fontSize : 11) * fontScale
  const valueLineHeight = Math.ceil(
    typeof value.lineHeight === "number"
      ? value.lineHeight * fontScale
      : valueFontSize * 1.3
  )
  const valueTextStyle = React.useMemo<TextStyle>(
    () => ({
      color: readColor(value.color),
      fontFamily: readColor(value.fontFamily),
      fontSize: valueFontSize,
      fontWeight: value.fontWeight as TextStyle["fontWeight"],
      fontVariant: value.fontVariant as TextStyle["fontVariant"],
    }),
    [
      value.color,
      value.fontFamily,
      value.fontWeight,
      value.fontVariant,
      valueFontSize,
    ]
  )
  const reveal = useMotion("reveal")
  const duration =
    animate && !reveal.isReduced && !reveal.isOff ? reveal.enterMs : 0
  // Read when the data changes, so a new formatter doesn't restart a run.
  const format = React.useRef(formatValue)
  format.current = formatValue

  const parts = React.useMemo(
    () => getParticleParts({ data, nameKey, valueKey, config }),
    [data, nameKey, valueKey, config]
  )
  const colors = useChartColors(parts.map((part) => part.paint))
  const layout = React.useMemo(
    () =>
      size
        ? getParticleLayout({
            parts,
            size,
            spacing: GRAIN_SPACING,
            max,
            fontSize,
          })
        : null,
    [parts, size, max, fontSize]
  )
  const table = React.useMemo(
    () => getParticleTable(parts, formatValue),
    [parts, formatValue]
  )
  const { groups, colorOf } = React.useMemo(
    () => getColorGroups(layout?.bars ?? []),
    [layout]
  )
  const layoutKey = layout ? getLayoutKey(layout) : ""
  // The glasses, built again only when their shape changes, not when the
  // values in them do: new data keeps the same glasses.
  const [glassCache, setGlassCache] = React.useState<{
    key: string
    glasses: { d: string; offsets: Uint32Array }[]
  }>({ key: "", glasses: [] })
  const glassKey = `${layoutKey}:${grain}`
  let glasses = glassCache.glasses
  if (layout && glassCache.key !== glassKey) {
    glasses = layout.bars.map((bar) =>
      getParticleGrainPath(bar, layout.grainRadius, grain)
    )
    setGlassCache({ key: glassKey, glasses })
  }

  // One shared value per moving path, made again only when their number
  // changes.
  const barCount = layout?.bars.length ?? 0
  const pathCount = barCount * BAR_PATHS + groups.length * FADE_STEPS
  const paths = React.useMemo(
    () => Array.from({ length: pathCount }, () => makeMutable("")),
    [pathCount]
  )
  const geometryKey = `${layoutKey}:${grain}:${track}:${pathCount}`

  const geometry = useSharedValue<Geometry | null>(null)
  const run = useSharedValue<Run | null>(null)
  const burst = useSharedValue<BurstRequest>({ nonce: 0, bar: -1 })
  const frameState = useSharedValue<FrameState | null>(null)
  const bodies = useSharedValue<Bodies | null>(null)
  const crests = useSharedValue<number[]>([])
  const texts = useSharedValue<string[]>([])
  const clock = useSharedValue<Clock>({ run: -1, progress: 0 })

  const runId = React.useRef(0)
  const burstNonce = React.useRef(0)
  const drawn = React.useRef<{ key: string; counts: number[] } | null>(null)
  // Whether the glasses about to mount pour in: the first draw, with motion.
  // They mount empty for a pour, else full.
  const isPouring = duration > 0 && drawn.current === null
  const lastRun = React.useRef<{
    run: Run
    capacities: number[]
    fromValues: number[]
    toValues: number[]
    toCounts: number[]
  } | null>(null)
  const setters = React.useRef<BodySetter[]>([])
  // The values each count starts from while a run plays, else null.
  const [countFrom, setCountFrom] = React.useState<string[] | null>(null)
  const shownKey = React.useRef(geometryKey)
  shownKey.current = geometryKey

  // React redraws the glasses the frame callback asks for.
  const setBodies = React.useCallback((key: string, changes: number[]) => {
    if (key !== shownKey.current) return
    for (let at = 0; at < changes.length; at += 2) {
      const bar = changes[at]
      const pile = changes[at + 1]
      if (bar === undefined || pile === undefined) continue
      setters.current[bar]?.(pile)
    }
  }, [])

  // The frame loop, on the UI thread: plays the transition and any burst,
  // then stops itself until something moves the sand again.
  const idleRef = React.useRef<(id: number, nonce: number) => void>(() => {})
  const onIdle = React.useCallback((id: number, nonce: number) => {
    idleRef.current(id, nonce)
  }, [])
  const tick = React.useCallback(
    (info: FrameInfo) => {
      "worklet"
      const scene = geometry.value
      const current = run.value
      const drawnBodies = bodies.value
      if (
        !scene ||
        !current ||
        !drawnBodies ||
        current.key !== scene.key ||
        drawnBodies.key !== scene.key
      ) {
        return
      }
      let state = frameState.value
      if (
        !state ||
        state.key !== scene.key ||
        state.slices.length !== paths.length
      ) {
        state = createFrameState(scene, paths.length)
        frameState.value = state
      }
      // The clock steps at most a slow frame at a time, so a pour that
      // starts while the screen is still mounting plays instead of skipping.
      const step = Math.min(MAX_FRAME_MS, info.timeSincePreviousFrame ?? 0)
      if (state.runId !== current.id) {
        state.runId = current.id
        state.played = 0
      } else {
        state.played += step
      }
      const progress =
        current.duration > 0 ? Math.min(1, state.played / current.duration) : 1
      clock.value = { run: current.id, progress }
      const buffer = readPackedParticleFrame(
        current.flights,
        current.from,
        scene.capacity,
        progress,
        state.buffer
      )
      const bars = scene.capacity.length

      // A finger on a pile bursts its top.
      const request = burst.value
      if (request.nonce !== state.burst) {
        state.burst = request.nonce
        const capacity = scene.capacity[request.bar]
        if (capacity !== undefined) {
          let motion = state.motions[request.bar]
          if (!motion) {
            motion = createGrainMotion(capacity)
            state.motions[request.bar] = motion
          }
          const count = Math.min(capacity, buffer.counts[request.bar] ?? 0)
          const layer = scene.layer[request.bar] ?? 0
          burstGrains({ motion, count, layer, random: Math.random })
          const lowest = Math.max(0, count - layer)
          const moving = state.moving[request.bar] ?? -1
          state.moving[request.bar] =
            moving < 0 ? lowest : Math.min(moving, lowest)
        }
      }
      const elapsed = step / 1000
      let isSloshing = false
      for (let bar = 0; bar < bars; bar++) {
        const motion = state.motions[bar]
        if (!motion || (state.moving[bar] ?? -1) < 0) continue
        stepGrainMotion(motion, elapsed)
        if (isGrainMotionAtRest(motion)) state.moving[bar] = -1
        else isSloshing = true
      }
      const isPlaying = progress < 1 || isSloshing

      // Each glass: React draws the settled sand and the empty glass; the
      // surface between them is drawn here until React catches up.
      const changes: number[] = []
      let isCaughtUp = true
      let hasCommitted = false
      state.askFrames += 1
      const canAsk = !isPlaying || state.askFrames >= ASK_EVERY
      let crestsChanged = state.crests.length !== bars
      let textsChanged = state.texts.length !== bars
      for (let bar = 0; bar < bars; bar++) {
        const capacity = scene.capacity[bar] ?? 0
        const glass = scene.glass[bar] ?? ""
        const offsets = scene.offsets[bar] ?? []
        const count = Math.min(capacity, Math.max(0, buffer.counts[bar] ?? 0))
        const moving = state.moving[bar] ?? -1
        const resting = moving < 0 ? count : Math.min(count, moving)
        const base = bar * BAR_PATHS

        // Ask React for the sand up to the chunk under the surface, two
        // lower while the pile shrinks so React's slice stays under it, and
        // exactly the pile at rest. While sand moves, asks go out every few
        // frames: each React commit has Reanimated send every moving path
        // again.
        const isGrowing = (current.to[bar] ?? 0) >= (current.from[bar] ?? 0)
        const pileAsk = isPlaying
          ? Math.max(
              0,
              (Math.floor(resting / CHUNK) - (isGrowing ? 0 : 2)) * CHUNK
            )
          : resting
        if (canAsk && pileAsk !== state.pileAsked[bar]) {
          state.pileAsked[bar] = pileAsk
          changes.push(bar, pileAsk)
        }
        const pileDrawn = drawnBodies.pile[bar] ?? 0
        // A new slice can land a frame after React reports it; the surface
        // keeps covering the old one meanwhile. The pile is opaque, so the
        // overlap doesn't show.
        if (pileDrawn !== state.pileSeen[bar]) {
          hasCommitted = true
          state.pileHeld[bar] = Math.min(state.pileSeen[bar] ?? 0, pileDrawn)
          state.pileSeen[bar] = pileDrawn
          state.holdFrames[bar] = HOLD_FRAMES
        }
        let pileFrom = Math.min(pileDrawn, pileAsk)
        const held = state.holdFrames[bar] ?? 0
        if (held > 0) {
          pileFrom = Math.min(pileFrom, state.pileHeld[bar] ?? 0)
          state.holdFrames[bar] = held - 1
          isCaughtUp = false
        }
        if (pileDrawn !== pileAsk || pileAsk !== state.pileAsked[bar]) {
          isCaughtUp = false
        }
        showSlice(
          state,
          paths,
          base,
          glass,
          offsets,
          Math.min(pileFrom, resting),
          resting
        )
        const loose = paths[base + 1]
        const motion = state.motions[bar]
        if (loose && motion && resting < count) {
          const slots = scene.slots[bar] ?? []
          const commands: string[] = []
          for (let slot = resting; slot < count; slot++) {
            commands.push(
              getGrainCommand(
                (slots[slot * 2] ?? 0) + (motion.offsetX[slot] ?? 0),
                (slots[slot * 2 + 1] ?? 0) + (motion.offsetY[slot] ?? 0),
                scene.shape
              )
            )
          }
          loose.value = commands.join("")
          state.slices[base + 1] = 1
        } else if (loose && state.slices[base + 1] !== 0) {
          loose.value = ""
          state.slices[base + 1] = 0
        }

        const crest = scene.crest[bar]?.[count] ?? 0
        if (state.crests[bar] !== crest) {
          state.crests[bar] = crest
          crestsChanged = true
        }
        const readouts = current.readouts[bar] ?? []
        const text =
          readouts[
            Math.min(
              readouts.length - 1,
              Math.max(0, count - (current.readoutFrom[bar] ?? 0))
            )
          ] ?? ""
        if (state.texts[bar] !== text) {
          state.texts[bar] = text
          textsChanged = true
        }
      }
      if (crestsChanged) crests.value = state.crests.slice(0, bars)
      // A React commit can blank a field whose text Reanimated set, and a
      // field skips text equal to what it last had. So while values count,
      // they're sent again after the glasses commit, and every few frames
      // for any other commit, with a zero-width space toggling on the end.
      // Counting every other frame reads as smooth and halves the fields'
      // layout; the last value always lands.
      state.textFrames += 1
      if (textsChanged || hasCommitted) state.textPending = true
      if (
        isPlaying &&
        state.textFrames >= 2 &&
        (state.textPending || state.textFrames >= TEXT_REFRESH)
      ) {
        state.textFrames = 0
        state.textPending = false
        state.textFlip = !state.textFlip
        const flip = state.textFlip ? "\u200b" : ""
        texts.value = state.texts.slice(0, bars).map((text) => text + flip)
      } else if (state.textPending && !isPlaying) {
        state.textPending = false
        texts.value = state.texts.slice(0, bars)
      }
      if (changes.length > 0) {
        state.askFrames = 0
        runOnJS(setBodies)(scene.key, changes)
      }

      // Grains in the air: one path per colour and fade step.
      const layerCount = paths.length - bars * BAR_PATHS
      const layers: string[][] = []
      for (let index = 0; index < layerCount; index++) layers.push([])
      // A poured stream stacks hundreds of grains in one column. The sand
      // is opaque, so a grain landing mostly over one already drawn this
      // frame, in the same colour, is skipped: the picture is the same and
      // the path smaller. Fading grains all draw.
      const columns = Math.ceil(scene.width / scene.cell)
      const cells = columns * Math.ceil(scene.height / scene.cell)
      const size = cells * Math.max(1, layerCount / FADE_STEPS)
      if (!state.stamps || state.stamps.length !== size) {
        state.stamps = new Uint32Array(size)
      }
      const stamps = state.stamps
      state.frame += 1
      const frame = state.frame
      for (let index = 0; index < buffer.flying; index++) {
        const fade = Math.ceil((buffer.opacity[index] ?? 0) * FADE_STEPS)
        if (fade <= 0) continue
        const group: number = scene.colorOf[buffer.bar[index] ?? 0] ?? 0
        const x = buffer.x[index] ?? 0
        const y = buffer.y[index] ?? 0
        if (fade === FADE_STEPS) {
          // A pour too big to draw whole draws the same share of its
          // grains all the way down; the piles still count every one.
          const flight = buffer.flight[index] ?? 0
          const pick = ((Math.imul(flight + 1, 2654435761) >>> 0) % 1000) / 1000
          if (pick >= current.keep) continue
        }
        if (fade === FADE_STEPS && x >= 0 && y >= 0) {
          const column = Math.floor(x / scene.cell)
          const row = Math.floor(y / scene.cell)
          if (column < columns) {
            const cell = group * cells + row * columns + column
            if (cell < size) {
              if (stamps[cell] === frame) continue
              stamps[cell] = frame
            }
          }
        }
        layers[group * FADE_STEPS + fade - 1]?.push(
          getGrainCommand(x, y, scene.shape)
        )
      }
      for (let index = 0; index < layerCount; index++) {
        const commands = layers[index] ?? []
        const target = paths[bars * BAR_PATHS + index]
        if (!target) continue
        if (commands.length > 0) {
          target.value = commands.join("")
          state.flyingDrawn[index] = true
        } else if (state.flyingDrawn[index]) {
          target.value = ""
          state.flyingDrawn[index] = false
        }
      }

      if (!isPlaying && isCaughtUp) runOnJS(onIdle)(current.id, state.burst)
    },
    [
      geometry,
      run,
      burst,
      frameState,
      bodies,
      crests,
      texts,
      clock,
      paths,
      setBodies,
      onIdle,
    ]
  )
  const frameCallback = useFrameCallback(tick, false)
  idleRef.current = (id, nonce) => {
    if (id !== runId.current) return
    setCountFrom(null)
    if (nonce === burstNonce.current) frameCallback.setActive(false)
  }

  // A new layout or new data: pour in the first time, then move grains
  // between piles. A new size redraws in place.
  React.useEffect(() => {
    if (!layout) return
    const key = geometryKey
    const target = getParticleCounts(layout)
    const capacities = layout.bars.map((bar) => bar.capacity)
    const previous = drawn.current
    if (previous?.key !== key) {
      geometry.value = {
        key,
        capacity: capacities,
        glass: glasses.map((glass) => glass.d),
        offsets: glasses.map((glass) => Array.from(glass.offsets)),
        slots: layout.bars.map((bar) => Array.from(bar.slots)),
        crest: layout.bars.map((bar) => Array.from(bar.crest)),
        layer: layout.bars.map((bar) =>
          Math.max(4, Math.round((bar.width / layout.spacing) * 2))
        ),
        colorOf,
        shape: getGrainShape(layout.grainRadius, grain),
        width: layout.size.width,
        height: layout.size.height,
        cell: Math.max(0.5, layout.spacing * 0.75),
      }
      // As the glasses mount: empty before a pour, else already full, so a
      // chart that doesn't pour draws whole from its first frame.
      bodies.value = {
        key,
        pile: layout.bars.map((bar) =>
          duration > 0 && previous === null ? 0 : bar.count
        ),
      }
    }
    const isFirst = previous === null
    const isSameGlass = previous?.key === key
    const isAnimated = duration > 0 && (isFirst || isSameGlass)
    const from = !isAnimated
      ? target
      : isFirst
        ? target.map(() => 0)
        : previous.counts

    // Values count on from what they read now, mid-run or not.
    const before = lastRun.current
    let fromValues = layout.bars.map(() => 0)
    if (!isFirst && before) {
      const time = clock.value
      const progress = time.run === before.run.id ? time.progress : 1
      const frame = readPackedParticleFrame(
        before.run.flights,
        before.run.from,
        before.capacities,
        progress,
        createParticleFrameBuffer()
      )
      fromValues = layout.bars.map((_, index) =>
        getParticleValueAt({
          from: before.fromValues[index] ?? 0,
          to: before.toValues[index] ?? 0,
          fromCount: before.run.from[index] ?? 0,
          toCount: before.toCounts[index] ?? 0,
          count: frame.counts[index] ?? 0,
        })
      )
    }

    const transition = getParticleTransition({ layout, from, to: target, pour })
    runId.current += 1
    const next: Run = {
      id: runId.current,
      key,
      flights: packParticleFlights(transition),
      from: [...transition.from],
      to: target,
      keep: Math.min(
        1,
        FLYING_BUDGET / Math.max(1, transition.flights.length * IN_AIR_SHARE)
      ),
      // Nothing to move (the same counts again, or a new size) draws at once.
      duration:
        isAnimated && transition.flights.length > 0
          ? duration * (isFirst ? POUR_REVEALS : TRANSFER_REVEALS)
          : 0,
      ...getRunReadouts({
        bars: layout.bars,
        from: transition.from,
        to: target,
        fromValues,
        formatValue: format.current,
      }),
    }
    run.value = next
    setCountFrom(
      next.duration > 0
        ? next.readouts.map(
            (list, index) =>
              list[
                Math.max(0, (from[index] ?? 0) - (next.readoutFrom[index] ?? 0))
              ] ?? ""
          )
        : null
    )
    drawn.current = { key, counts: target }
    lastRun.current = {
      run: next,
      capacities,
      fromValues,
      toValues: layout.bars.map((bar) => bar.value ?? 0),
      toCounts: target,
    }
    frameCallback.setActive(true)
  }, [
    layout,
    geometryKey,
    glasses,
    duration,
    pour,
    grain,
    track,
    colorOf,
    geometry,
    bodies,
    run,
    clock,
    frameCallback,
  ])

  const activeIndex =
    active !== null && layout && active < layout.bars.length ? active : null
  const inspect = (next: number | null) => {
    setActive(next)
    // A finger landing on a pile bursts its top.
    if (next !== null && interactive && duration > 0 && layout?.bars[next]) {
      burstNonce.current += 1
      burst.value = { nonce: burstNonce.current, bar: next }
      frameCallback.setActive(true)
    }
    if (!onActiveChange) return
    const part = next === null ? null : parts[next]
    const datum = part ? data[part.row] : undefined
    onActiveChange(
      part && datum !== undefined
        ? { index: part.row, datum, key: part.id }
        : null
    )
  }

  const isEmpty = parts.length === 0
  const activePart = activeIndex === null ? undefined : parts[activeIndex]
  const band =
    layout && layout.bars.length > 0
      ? layout.size.width / layout.bars.length
      : 0
  const isReady =
    layout !== null &&
    paths.length === pathCount &&
    glasses.length === layout.bars.length

  return (
    <View
      data-slot="particle-chart"
      data-loading={loading}
      aria-busy={loading}
      className={cn("cn-particle-chart flex-col", className)}
      {...props}
    >
      <View
        data-slot="chart-plot"
        data-loading={loading && !isEmpty}
        onLayout={onLayout}
        className="cn-chart-plot cn-particle-chart-plot relative w-full"
      >
        {isReady &&
          layout.bars.map((bar, index) => {
            const glass = glasses[index]
            if (!glass) return null
            return (
              <MemoGlassBody
                key={`${geometryKey}:${bar.id}`}
                index={index}
                glass={glass}
                capacity={bar.capacity}
                bar={bar}
                spacing={layout.spacing}
                height={layout.size.height}
                fill={getChartColor(bar.paint, colors)}
                trackColor={trackColor}
                track={track}
                isDimmed={activeIndex !== null && activeIndex !== index}
                initialPile={isPouring ? 0 : bar.count}
                setters={setters}
                bodies={bodies}
              />
            )
          })}
        {isReady &&
          layout.bars.map((bar, index) => {
            // Each pile's surface and burst grains, over its settled sand
            // and in an SVG of their own, so a frame repaints only the
            // glasses that move. Wide enough for grains a burst throws.
            const base = index * BAR_PATHS
            const left = Math.floor(bar.x - layout.spacing * 4)
            const width = Math.ceil(bar.width + layout.spacing * 8)
            const fill = getChartColor(bar.paint, colors)
            return (
              <Svg
                key={bar.id}
                width={width}
                height={layout.size.height}
                viewBox={`${left} 0 ${width} ${layout.size.height}`}
                pointerEvents="none"
                importantForAccessibility="no-hide-descendants"
                style={{
                  position: "absolute",
                  left,
                  top: 0,
                  opacity:
                    activeIndex !== null && activeIndex !== index ? DIMMED : 1,
                }}
              >
                <MemoMovingPath path={paths[base]!} fill={fill} />
                <MemoMovingPath path={paths[base + 1]!} fill={fill} />
              </Svg>
            )
          })}
        {isReady && (
          // Grains in the air, over every glass.
          <Svg
            width={layout.size.width}
            height={layout.size.height}
            pointerEvents="none"
            style={{ position: "absolute", left: 0, top: 0 }}
            importantForAccessibility="no-hide-descendants"
          >
            <G data-slot="particle-chart-flying">
              {groups.map((paint, group) =>
                Array.from({ length: FADE_STEPS }, (_, step) => (
                  <MemoMovingPath
                    key={`${group}-${step}`}
                    path={
                      paths[barCount * BAR_PATHS + group * FADE_STEPS + step]!
                    }
                    fill={getChartColor(paint, colors)}
                    opacity={(step + 1) / FADE_STEPS}
                  />
                ))
              )}
            </G>
          </Svg>
        )}
        {layout &&
          layout.bars.map((bar, index) =>
            (values || index === activeIndex) && bar.value !== null ? (
              <ParticleValue
                key={bar.id}
                index={index}
                crests={crests}
                texts={texts}
                fallback={
                  bar.crest[isPouring ? 0 : bar.count] ?? layout.baseline
                }
                left={bar.x + bar.width / 2 - band / 2}
                width={band}
                isDimmed={activeIndex !== null && activeIndex !== index}
                textStyle={valueTextStyle}
                lineHeight={valueLineHeight}
                text={getParticleReadout(bar, bar.value, formatValue)}
                countFrom={countFrom?.[index] ?? null}
              />
            ) : null
          )}
        {layout &&
          layout.bars.map((bar, index) => (
            <View
              key={bar.id}
              data-slot="particle-chart-name"
              pointerEvents="none"
              importantForAccessibility="no-hide-descendants"
              accessibilityElementsHidden
              className="absolute items-center"
              style={{
                left: bar.x + bar.width / 2 - (band - 4) / 2,
                width: band - 4,
                top: layout.baseline + 6,
              }}
            >
              <Text
                numberOfLines={1}
                data-active={index === activeIndex}
                className="cn-particle-chart-name"
              >
                {bar.label}
              </Text>
            </View>
          ))}
        {isEmpty && <ChartEmpty loading={loading}>{empty}</ChartEmpty>}
        {!isEmpty && layout && (
          <ChartInspector
            label={label}
            count={layout.bars.length}
            active={activeIndex}
            onActiveChange={inspect}
            getIndexAt={(point) => getParticleBarAt(layout, point)}
            valueText={
              activePart
                ? `${activePart.label}: ${getParticleReadout(
                    activePart,
                    activePart.value,
                    formatValue
                  )}`
                : undefined
            }
          />
        )}
      </View>
      <ChartDataTable label={label} table={table} />
    </View>
  )
}

export { ParticleChart, type ParticleChartProps }
