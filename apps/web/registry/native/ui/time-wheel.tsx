import * as React from "react"
import { cn } from "cn"
import { View } from "react-native"
import { Gesture, GestureDetector } from "react-native-gesture-handler"
import Animated, {
  cancelAnimation,
  ReduceMotion,
  runOnJS,
  runOnUI,
  type SharedValue,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated"
import { useCSSVariable } from "uniwind"

import { CONTROL_LABELS } from "@/registry/fabricator/shared/lib/control-labels"
import { useLabels } from "@/registry/fabricator/shared/lib/locale"
import { getCriticalSpring } from "@/registry/fabricator/shared/lib/spring-model"
import {
  clampTime,
  fromHour12,
  getHourValues,
  getMinuteValues,
  getTimeOfDay,
  type HourCycle,
  joinTime,
  splitTime,
  type TimeParts,
  toHour12,
} from "@/registry/fabricator/shared/lib/time-input-model"
import {
  clampWheelPosition,
  getCoastCurve,
  getCoastProgress,
  getDrumRowStyle,
  getLoopedIndex,
  getNearestTurn,
  getRingOffset,
  getRingSize,
  getTapRows,
  getWheelGeometry,
  getWheelIndex,
  getWheelOverscroll,
  getWheelRelease,
  type WheelGeometry,
  type WheelRelease,
} from "@/registry/fabricator/shared/lib/time-wheel-model"
import { useMotionSprings } from "@/registry/native/lib/motion"
import { parseNumber } from "@/registry/native/lib/motion-tokens"
import { Text } from "@/registry/native/ui/text"

// Time Wheel: hours, minutes, optional seconds and AM/PM as scroll wheels, as
// in the iOS Clock app. Each column is a drum turned on the UI thread, with
// the website's model: drag, flick or tap it, and it always comes to rest
// with a whole row on the band, which is the value. A touch catches a turning
// drum, and letting go settles it on a row again. Hours, minutes and seconds
// loop, so 59 runs on into 00; AM/PM stops at its ends. The rows are drawn
// twice, muted and in the foreground clipped to the band, so a row changes
// colour as it crosses the band's edge. Under reduced motion the rows lie
// flat and jump. Accessibility actions step each column.

// Rows tall, as on the website.
const WHEEL_ROWS = 5
// Finger travel before a press turns the drum, in points.
const DRAG_SLOP = 4
// Sideways travel that leaves the touch to what's around the wheel.
const SIDEWAYS_SLOP = 16
// A position this close to a whole row is resting on it.
const REST_EPSILON = 0.001

type WheelItem = { value: number; text: string }

const TimeWheelRow = React.memo(function TimeWheelRow({
  row,
  text,
  position,
  ringSize,
  isLooping,
  geometry,
  isFlat,
  isSelected,
}: {
  row: number
  text: string
  position: SharedValue<number>
  ringSize: number
  isLooping: boolean
  geometry: WheelGeometry
  isFlat: boolean
  isSelected: boolean
}) {
  const style = useAnimatedStyle(() => {
    const layout = getDrumRowStyle(
      getRingOffset(row, position.value, ringSize, isLooping),
      geometry,
      isFlat
    )
    return {
      opacity: layout.opacity,
      transform: [
        { perspective: 1000 },
        { translateY: layout.translateY },
        { rotateX: `${layout.rotateX}deg` },
      ],
    }
  })
  return (
    <Animated.View
      data-slot="time-wheel-item"
      className="cn-time-wheel-item absolute inset-x-0 items-center justify-center"
      style={[
        {
          top: (geometry.radius * 2 - geometry.rowHeight) / 2,
          height: geometry.rowHeight,
        },
        style,
      ]}
    >
      <Text
        className={cn(
          "cn-time-wheel-item-text",
          isSelected ? "text-foreground" : "text-muted-foreground"
        )}
      >
        {text}
      </Text>
    </Animated.View>
  )
})

function TimeWheelLayer({
  rows,
  items,
  isSelected = false,
  ...rowProps
}: {
  rows: number[]
  items: WheelItem[]
  isSelected?: boolean
  position: SharedValue<number>
  ringSize: number
  isLooping: boolean
  geometry: WheelGeometry
  isFlat: boolean
}) {
  return rows.map((row) => (
    <TimeWheelRow
      key={row}
      row={row}
      text={items[getLoopedIndex(row, items.length)]?.text ?? ""}
      isSelected={isSelected}
      {...rowProps}
    />
  ))
}

function TimeWheelColumn({
  label,
  items,
  value,
  rowCount,
  isLooping = true,
  onValueChange,
}: {
  label: string
  items: WheelItem[]
  value: number
  rowCount: number
  isLooping?: boolean
  onValueChange: (value: number) => void
}) {
  const rowHeight = parseNumber(useCSSVariable("--density-36"), 36)
  const height = rowHeight * rowCount
  const geometry = React.useMemo(
    () => getWheelGeometry(height, rowHeight),
    [height, rowHeight]
  )
  const { springs } = useMotionSprings()
  // As on the website: reduced motion, or motion off, lays the rows flat.
  const isFlat = springs === null
  // Placing a row eases onto it; a flick that runs out of rows bounces.
  const settleSprings = React.useMemo(() => {
    if (!springs) return null
    return { settle: getCriticalSpring(springs.settle), bounce: springs.settle }
  }, [springs])
  const count = items.length
  const index = getWheelIndex(
    items.map((item) => item.value),
    value
  )
  const ringSize = getRingSize(count, geometry.reach, isLooping)
  const rows = React.useMemo(
    () => Array.from({ length: ringSize }, (_, row) => row),
    [ringSize]
  )

  // The drum's position in rows: unbounded on a looping column, whole at
  // rest. `target` is the row it rests on, or is heading for.
  const position = useSharedValue(index)
  const target = useSharedValue(index)
  const dragStart = useSharedValue(index)
  const isDragging = useSharedValue(false)
  // Bumped by every turn, so a turn that's replaced doesn't mark the drum
  // as resting.
  const turnId = useSharedValue(0)
  const isTurning = useSharedValue(false)

  const latest = React.useRef({ items, value, onValueChange })
  React.useLayoutEffect(() => {
    latest.current = { items, value, onValueChange }
  })

  // The row on the band becomes the value.
  const commit = React.useCallback((row: number) => {
    const { items, value, onValueChange } = latest.current
    const next = items[getLoopedIndex(row, items.length)]
    if (next && next.value !== value) onValueChange(next.value)
  }, [])

  /** Turns the drum onto `to`, the way the release asks; at once when flat. */
  const turnTo = React.useCallback(
    (
      to: number,
      velocity: number,
      motion: WheelRelease["motion"] = "settle"
    ) => {
      "worklet"
      target.value = to
      turnId.value += 1
      const id = turnId.value
      if (isFlat || !settleSprings) {
        cancelAnimation(position)
        position.value = to
        isTurning.value = false
        return
      }
      isTurning.value = true
      const onDone = (isFinished?: boolean) => {
        "worklet"
        if (isFinished && turnId.value === id) isTurning.value = false
      }
      const coast =
        motion === "coast" ? getCoastCurve(position.value, to, velocity) : null
      if (coast) {
        const { sharpness } = coast
        position.value = withTiming(
          to,
          {
            duration: coast.seconds * 1000,
            easing: (progress) => {
              "worklet"
              return getCoastProgress(progress, sharpness)
            },
            reduceMotion: ReduceMotion.Never,
          },
          onDone
        )
        return
      }
      const spring =
        motion === "settle" ? settleSprings.settle : settleSprings.bounce
      position.value = withSpring(
        to,
        { ...spring, mass: 1, velocity, reduceMotion: ReduceMotion.Never },
        onDone
      )
    },
    [isFlat, isTurning, position, settleSprings, target, turnId]
  )

  const gesture = React.useMemo(() => {
    // A touch that stopped a turning drum, and didn't tap or drag it, still
    // has to come to rest on a row.
    const settleCaught = () => {
      "worklet"
      if (isTurning.value) return
      const nearest = clampWheelPosition(
        Math.round(position.value),
        count,
        isLooping
      )
      if (
        Math.abs(position.value - nearest) < REST_EPSILON &&
        target.value === nearest
      ) {
        return
      }
      turnTo(nearest, 0)
      runOnJS(commit)(nearest)
    }

    const pan = Gesture.Pan()
      .activeOffsetY([-DRAG_SLOP, DRAG_SLOP])
      .failOffsetX([-SIDEWAYS_SLOP, SIDEWAYS_SLOP])
      .onBegin(() => {
        cancelAnimation(position)
        isTurning.value = false
        dragStart.value = position.value
      })
      .onStart(() => {
        isDragging.value = true
      })
      .onUpdate((event) => {
        position.value = getWheelOverscroll(
          dragStart.value - event.translationY / rowHeight,
          count,
          isLooping
        )
      })
      .onEnd((event) => {
        const velocity = -event.velocityY / rowHeight
        const release = getWheelRelease(
          position.value,
          velocity,
          count,
          isLooping,
          isFlat
        )
        turnTo(release.target, velocity, release.motion)
        runOnJS(commit)(release.target)
      })
      .onFinalize((_event, isSuccess) => {
        isDragging.value = false
        if (!isSuccess) settleCaught()
      })

    const tap = Gesture.Tap().onEnd((event, isSuccess) => {
      if (!isSuccess) return
      const rows = getTapRows(event.y - height / 2, geometry, isFlat)
      const to = clampWheelPosition(
        Math.round(position.value) + rows,
        count,
        isLooping
      )
      turnTo(to, 0)
      runOnJS(commit)(to)
    })

    return Gesture.Race(pan, tap)
  }, [
    commit,
    count,
    dragStart,
    geometry,
    height,
    isDragging,
    isFlat,
    isLooping,
    isTurning,
    position,
    rowHeight,
    target,
    turnTo,
  ])

  // A value from outside (typed, clamped to a range, another column) turns
  // the drum, the short way round. A turn already heading there carries on.
  React.useEffect(() => {
    if (isDragging.get()) return
    const heading = target.get()
    if (getLoopedIndex(heading, count) === index) return
    runOnUI(turnTo)(getNearestTurn(heading, index, count, isLooping), 0)
  }, [count, index, isDragging, isLooping, target, turnTo])

  const step = (offset: number) => {
    const to = clampWheelPosition(target.get() + offset, count, isLooping)
    runOnUI(turnTo)(to, 0)
    commit(to)
  }

  const layer = { rows, items, position, ringSize, isLooping, geometry, isFlat }
  const bandTop = (height - rowHeight) / 2

  return (
    <View
      data-slot="time-wheel-column"
      className="cn-time-wheel-column"
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      accessibilityValue={{ text: items[index]?.text }}
      accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
      onAccessibilityAction={(event) =>
        step(event.nativeEvent.actionName === "increment" ? 1 : -1)
      }
    >
      <GestureDetector gesture={gesture}>
        <View
          className="cn-time-wheel-drum relative overflow-hidden"
          style={{ height }}
        >
          <View
            data-slot="time-wheel-layer"
            pointerEvents="none"
            className="cn-time-wheel-layer absolute inset-0"
          >
            <TimeWheelLayer {...layer} />
          </View>
          <View
            data-slot="time-wheel-layer"
            data-selected
            pointerEvents="none"
            className="cn-time-wheel-layer absolute inset-x-0 overflow-hidden"
            style={{ top: bandTop, height: rowHeight }}
          >
            <View
              className="absolute inset-x-0"
              style={{ top: -bandTop, height }}
            >
              <TimeWheelLayer {...layer} isSelected />
            </View>
          </View>
        </View>
      </GestureDetector>
    </View>
  )
}

function TimeWheel({
  value,
  onValueChange,
  hourCycle,
  hasSeconds = false,
  step = 1,
  minTime,
  maxTime,
  label,
  rows = WHEEL_ROWS,
  className,
  ...props
}: Omit<React.ComponentProps<typeof View>, "defaultValue"> & {
  value: string | undefined
  onValueChange: (value: string) => void
  hourCycle: HourCycle
  hasSeconds?: boolean
  step?: number
  minTime?: string
  maxTime?: string
  label?: string
  /**
   * Rows tall, five by default. The website's wheel takes its parent's
   * height; a native drum is measured in rows.
   */
  rows?: number
}) {
  const labels = useLabels(CONTROL_LABELS)
  const [now] = React.useState(() => getTimeOfDay(new Date()))
  const parts = splitTime(value ?? now)
  const { hour, meridiem } = toHour12(parts.hours)
  const pad = (number: number) => String(number).padStart(2, "0")
  const hourItems = React.useMemo(
    () =>
      getHourValues(hourCycle).map((hours) => ({
        value: hours,
        text: hourCycle === 12 ? String(hours) : pad(hours),
      })),
    [hourCycle]
  )
  const minuteItems = React.useMemo(
    () =>
      getMinuteValues(step).map((minutes) => ({
        value: minutes,
        text: pad(minutes),
      })),
    [step]
  )
  const secondItems = React.useMemo(
    () =>
      getMinuteValues(1).map((seconds) => ({
        value: seconds,
        text: pad(seconds),
      })),
    []
  )
  const meridiemItems = React.useMemo(
    () => [
      { value: 0, text: "AM" },
      { value: 1, text: "PM" },
    ],
    []
  )
  const rowHeight = parseNumber(useCSSVariable("--density-36"), 36)

  // Columns settle one at a time: merge into the newest time so one column's
  // change doesn't undo another's.
  const latestParts = React.useRef(parts)
  React.useLayoutEffect(() => {
    latestParts.current = parts
  })
  const change = (next: Partial<TimeParts>) => {
    const merged = { ...latestParts.current, ...next }
    latestParts.current = merged
    onValueChange(
      clampTime(joinTime(merged, { hasSeconds }), { minTime, maxTime })
    )
  }

  return (
    <View
      data-slot="time-wheel"
      accessibilityLabel={label ?? labels.time}
      className={cn(
        "cn-time-wheel relative flex-row justify-center",
        className
      )}
      {...props}
    >
      <View
        pointerEvents="none"
        data-slot="time-wheel-band"
        className="cn-time-wheel-band absolute inset-x-0"
        style={{ top: (rowHeight * (rows - 1)) / 2, height: rowHeight }}
      />
      <TimeWheelColumn
        rowCount={rows}
        label={labels.hours}
        items={hourItems}
        value={hourCycle === 12 ? hour : parts.hours}
        onValueChange={(hours) =>
          change({
            hours:
              hourCycle === 12
                ? fromHour12(
                    hours,
                    toHour12(latestParts.current.hours).meridiem
                  )
                : hours,
          })
        }
      />
      <TimeWheelColumn
        rowCount={rows}
        label={labels.minutes}
        items={minuteItems}
        value={parts.minutes}
        onValueChange={(minutes) => change({ minutes })}
      />
      {hasSeconds && (
        <TimeWheelColumn
          rowCount={rows}
          label={labels.seconds}
          items={secondItems}
          value={parts.seconds}
          onValueChange={(seconds) => change({ seconds })}
        />
      )}
      {hourCycle === 12 && (
        <TimeWheelColumn
          rowCount={rows}
          label={labels.meridiem}
          items={meridiemItems}
          value={meridiem === "PM" ? 1 : 0}
          isLooping={false}
          onValueChange={(next) =>
            change({
              hours: fromHour12(
                toHour12(latestParts.current.hours).hour,
                next ? "PM" : "AM"
              ),
            })
          }
        />
      )}
    </View>
  )
}

export { TimeWheel }
