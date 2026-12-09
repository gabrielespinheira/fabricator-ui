import * as React from "react"
import { cva } from "class-variance-authority"
import { cn } from "cn"
import { View, type ViewProps } from "react-native"
import Svg, { G, Path } from "react-native-svg"
import { useResolveClassNames } from "uniwind"

import {
  type ChartActive,
  type ChartConfig,
  type ChartDatum,
} from "@/registry/fabricator/shared/lib/chart-model"
import {
  burstGrains,
  createGrainMotion,
  getLooseGrainPath,
  getParticleBarAt,
  getParticleCounts,
  getParticleFrame,
  getParticleGrainPath,
  getParticleLayout,
  getParticleParts,
  getParticleReadout,
  getParticleTable,
  getParticleTransition,
  getParticleValueAt,
  isGrainMotionAtRest,
  stepGrainMotion,
  type FlyingGrain,
  type GrainMotion,
  type ParticleBar,
  type ParticleGrain,
  type ParticleLayout,
  type ParticlePour,
  type ParticleTransition,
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

// A bar chart of sand, from the website's model: each bar a glass of
// grains with a mounded top. Grains pour in once the plot has a size and
// fly between piles when the data changes, the values counting with them; a
// finger on a pile bursts its top. Each glass is one path sliced per frame,
// with grains a little coarser than the website's so the JS thread keeps up.

// Read as styles: the empty glass and the dimmed opacity.
const trackStyle = cva("cn-particle-chart-track")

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

const NO_CONFIG: ChartConfig = {}
/** Points between grain centres on React Native. */
const GRAIN_SPACING = 4.5
const POUR_REVEALS = 1.8
const TRANSFER_REVEALS = 1.5
const DIMMED = 0.4

type Run = {
  transition: ParticleTransition
  start: number
  duration: number
  fromValues: number[]
}

type Shown = {
  counts: number[]
  values: (number | null)[]
  flying: FlyingGrain[]
  /** Each glass's resting grains and the empty rest of it, as paths. */
  piles: string[]
  tracks: string[]
}

function getLayoutKey(layout: ParticleLayout) {
  return `${layout.size.width}x${layout.size.height}:${layout.bars
    .map((bar) => `${bar.id}/${bar.capacity}`)
    .join(",")}`
}

const FADE_STEPS = 4

/**
 * A glass's resting grains: a slice of its path while they rest, and a
 * path of their own while they slosh off their slots.
 */
function getPilePath({
  bar,
  glass,
  motion,
  count,
  radius,
  grain,
}: {
  bar: ParticleBar
  glass: { d: string; offsets: Uint32Array } | undefined
  motion: GrainMotion | undefined
  count: number
  radius: number
  grain: ParticleGrain
}) {
  if (!glass) return ""
  if (!motion || isGrainMotionAtRest(motion)) {
    return glass.d.slice(0, glass.offsets[count])
  }
  return getLooseGrainPath(
    Array.from({ length: count }, (_, slot) => ({
      x: bar.slots[slot * 2] + motion.offsetX[slot],
      y: bar.slots[slot * 2 + 1] + motion.offsetY[slot],
    })),
    radius,
    grain
  )
}

/** Grains in the air, one path per bar and opacity step. */
function getFlyingLayers(flying: readonly FlyingGrain[]) {
  const layers = new Map<
    string,
    { bar: number; opacity: number; grains: FlyingGrain[] }
  >()
  for (const grain of flying) {
    const opacity = Math.ceil(grain.opacity * FADE_STEPS) / FADE_STEPS
    if (opacity <= 0) continue
    const key = `${grain.bar}-${opacity}`
    const layer = layers.get(key)
    if (layer) layer.grains.push(grain)
    else layers.set(key, { bar: grain.bar, opacity, grains: [grain] })
  }
  return [...layers.values()]
}

function readColor(style: { color?: unknown }) {
  return typeof style.color === "string" ? style.color : undefined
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
  const { onLayout, size, fontSize } = useChartSize()
  const [active, setActive] = React.useState<number | null>(null)
  const trackColor = readColor(useResolveClassNames(trackStyle()))
  const reveal = useMotion("reveal")
  const duration =
    animate && !reveal.isReduced && !reveal.isOff ? reveal.enterMs : 0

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
  const glassPaths = React.useMemo(
    () =>
      layout
        ? layout.bars.map((bar) =>
            getParticleGrainPath(bar, layout.grainRadius, grain)
          )
        : [],
    [layout, grain]
  )
  const table = React.useMemo(
    () => getParticleTable(parts, formatValue),
    [parts, formatValue]
  )

  const [shown, setShown] = React.useState<Shown>({
    counts: [],
    values: [],
    flying: [],
    piles: [],
    tracks: [],
  })
  const shownValues = React.useRef<(number | null)[]>([])
  const run = React.useRef<Run | null>(null)
  const motions = React.useRef<GrainMotion[]>([])
  const drawn = React.useRef<{ key: string; counts: number[] } | null>(null)
  const frame = React.useRef(0)

  // The frame loop: runs while a transition plays or grains still slosh,
  // then stops until something moves them again.
  const play = React.useCallback(() => {
    cancelAnimationFrame(frame.current)
    if (!layout) return
    let last = 0
    const tick = (now: number) => {
      const current = run.current
      const progress = current
        ? Math.min(1, (now - current.start) / Math.max(1, current.duration))
        : 1
      const transitionFrame = current
        ? getParticleFrame(layout, current.transition, progress)
        : {
            counts: drawn.current?.counts ?? getParticleCounts(layout),
            flying: [],
          }
      const elapsed = last ? (now - last) / 1000 : 0
      last = now
      let isResting = true
      for (const motion of motions.current) {
        stepGrainMotion(motion, elapsed)
        if (!isGrainMotionAtRest(motion)) isResting = false
      }
      const counts = layout.bars.map((bar, index) =>
        Math.min(bar.capacity, transitionFrame.counts[index] ?? 0)
      )
      const values = layout.bars.map((bar, index) => {
        if (bar.value === null) return null
        if (!current) return bar.value
        return getParticleValueAt({
          from: current.fromValues[index] ?? 0,
          to: bar.value,
          fromCount: current.transition.from[index] ?? 0,
          toCount: current.transition.to[index] ?? 0,
          count: counts[index],
        })
      })
      shownValues.current = values
      setShown({
        counts,
        values,
        flying: transitionFrame.flying,
        piles: layout.bars.map((bar, index) =>
          getPilePath({
            bar,
            glass: glassPaths[index],
            motion: motions.current[index],
            count: counts[index],
            radius: layout.grainRadius,
            grain,
          })
        ),
        tracks: layout.bars.map((_, index) => {
          const glass = glassPaths[index]
          return glass ? glass.d.slice(glass.offsets[counts[index]]) : ""
        }),
      })
      if (progress >= 1) run.current = null
      if (progress < 1 || !isResting) {
        frame.current = requestAnimationFrame(tick)
      }
    }
    frame.current = requestAnimationFrame(tick)
  }, [layout, glassPaths, grain])

  // A new layout or new data: pour in the first time, then move grains
  // between piles. A new size redraws in place.
  React.useEffect(() => {
    if (!layout) return
    const key = getLayoutKey(layout)
    const target = getParticleCounts(layout)
    const previous = drawn.current
    if (previous?.key !== key) {
      motions.current = layout.bars.map((bar) =>
        createGrainMotion(bar.capacity)
      )
    }
    const isFirst = previous === null
    const isSameGlass = previous?.key === key
    if (duration > 0 && (isFirst || isSameGlass)) {
      const from = isFirst ? target.map(() => 0) : previous.counts
      run.current = {
        transition: getParticleTransition({ layout, from, to: target, pour }),
        start: performance.now(),
        duration: duration * (isFirst ? POUR_REVEALS : TRANSFER_REVEALS),
        fromValues: layout.bars.map((_, index) =>
          isFirst ? 0 : (shownValues.current[index] ?? 0)
        ),
      }
    } else {
      run.current = null
    }
    drawn.current = { key, counts: target }
    play()
  }, [layout, duration, pour, play])

  React.useEffect(() => () => cancelAnimationFrame(frame.current), [])

  const activeIndex =
    active !== null && layout && active < layout.bars.length ? active : null
  const inspect = (next: number | null) => {
    setActive(next)
    // A finger landing on a pile bursts its top.
    const bar = next === null ? undefined : layout?.bars[next]
    const motion = next === null ? undefined : motions.current[next]
    if (
      next !== null &&
      bar &&
      motion &&
      interactive &&
      duration > 0 &&
      layout
    ) {
      burstGrains({
        motion,
        count: shown.counts[next] ?? bar.count,
        layer: Math.max(4, Math.round((bar.width / layout.spacing) * 2)),
        random: Math.random,
      })
      if (!run.current) play()
    }
    if (!onActiveChange) return
    const part = next === null ? null : parts[next]
    onActiveChange(
      part ? { index: part.row, datum: data[part.row], key: part.id } : null
    )
  }

  const isEmpty = parts.length === 0
  const band =
    layout && layout.bars.length > 0
      ? layout.size.width / layout.bars.length
      : 0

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
        data-loading={loading}
        onLayout={onLayout}
        className="cn-chart-plot cn-particle-chart-plot relative w-full"
      >
        {layout && (
          <Svg
            width={layout.size.width}
            height={layout.size.height}
            style={{ position: "absolute" }}
            importantForAccessibility="no-hide-descendants"
          >
            {layout.bars.map((bar, index) => (
              <G
                key={bar.id}
                data-slot="particle-chart-bar"
                opacity={
                  activeIndex !== null && activeIndex !== index ? DIMMED : 1
                }
              >
                {track && shown.tracks[index] && (
                  <Path d={shown.tracks[index]} fill={trackColor} />
                )}
                {shown.piles[index] && (
                  <Path
                    d={shown.piles[index]}
                    fill={getChartColor(bar.paint, colors)}
                  />
                )}
              </G>
            ))}
            {getFlyingLayers(shown.flying).map((layer) => {
              const bar = layout.bars[layer.bar]
              if (!bar) return null
              return (
                <Path
                  key={`${layer.bar}-${layer.opacity}`}
                  data-slot="particle-chart-flying"
                  d={getLooseGrainPath(layer.grains, layout.grainRadius, grain)}
                  fill={getChartColor(bar.paint, colors)}
                  opacity={layer.opacity}
                />
              )
            })}
          </Svg>
        )}
        {layout &&
          layout.bars.map((bar, index) => {
            const count = shown.counts[index] ?? 0
            const isShowing =
              (values || index === activeIndex) && bar.value !== null
            return (
              <React.Fragment key={bar.id}>
                {isShowing && (
                  <View
                    data-slot="particle-chart-value"
                    pointerEvents="none"
                    importantForAccessibility="no-hide-descendants"
                    accessibilityElementsHidden
                    className="absolute items-center"
                    style={{
                      left: bar.x + bar.width / 2 - band / 2,
                      width: band,
                      top:
                        bar.crest[Math.min(bar.capacity, count)] - fontSize * 2,
                      opacity:
                        activeIndex !== null && activeIndex !== index
                          ? DIMMED
                          : 1,
                    }}
                  >
                    <Text numberOfLines={1} className="cn-particle-chart-value">
                      {getParticleReadout(
                        bar,
                        shown.values[index] ?? bar.value,
                        formatValue
                      )}
                    </Text>
                  </View>
                )}
                <View
                  data-slot="particle-chart-name"
                  pointerEvents="none"
                  importantForAccessibility="no-hide-descendants"
                  accessibilityElementsHidden
                  className="absolute items-center"
                  style={{
                    left: bar.x + bar.width / 2 - band / 2,
                    width: band,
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
              </React.Fragment>
            )
          })}
        {isEmpty && !loading && <ChartEmpty>{empty}</ChartEmpty>}
        {!isEmpty && layout && (
          <ChartInspector
            label={label}
            count={layout.bars.length}
            active={activeIndex}
            onActiveChange={inspect}
            getIndexAt={(point) => getParticleBarAt(layout, point)}
            valueText={
              activeIndex === null
                ? undefined
                : `${parts[activeIndex].label}: ${getParticleReadout(
                    parts[activeIndex],
                    parts[activeIndex].value,
                    formatValue
                  )}`
            }
          />
        )}
      </View>
      <ChartDataTable label={label} table={table} />
    </View>
  )
}

export { ParticleChart, type ParticleChartProps }
