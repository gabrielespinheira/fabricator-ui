// How something moves: an easing curve with handles to pull, a spring, and a
// whole transition that is one or the other.
import * as React from "react"
import { cn } from "cn"
import { View } from "react-native"
import { Gesture, GestureDetector } from "react-native-gesture-handler"
import Svg, { Path, Polyline } from "react-native-svg"
import { useResolveClassNames } from "uniwind"

import {
  type ControlValueProps,
  useControl,
  useControlDraft,
} from "@/registry/fabricator/shared/hooks/use-controls"
import {
  clampEasing,
  DEFAULT_EASING,
  DEFAULT_SPRING,
  DEFAULT_TRANSITION,
  EASING_OVERSHOOT,
  EASING_PRESETS,
  type EasingValue,
  getEasingHeight,
  getEasingName,
  getEasingPath,
  getEasingPreset,
  getEasingTop,
  getSpringCurve,
  getSpringLabel,
  getSpringPoints,
  getTransitionLabel,
  parseEasing,
  type SpringValue,
  type TransitionValue,
} from "@/registry/fabricator/shared/lib/control-motion-model"
import {
  ControlPopup,
  type ControlRowOptions,
  renderInRow,
  withTitle,
} from "@/registry/native/ui/control"
import {
  ControlSegmented,
  ControlSelect,
} from "@/registry/native/ui/control-choice"
import { ControlNumber } from "@/registry/native/ui/control-number"
import { ControlText } from "@/registry/native/ui/control-text"
import { Text } from "@/registry/native/ui/text"

type EditorProps<T> = {
  value: T
  onValueChange: (value: T) => void
  onValueCommitted: () => void
}

/** The curve in a closed control: an easing's path or a spring's points. */
function CurveMark({ path, points }: { path?: string; points?: string }) {
  const { color } = useResolveClassNames("text-foreground")
  const line = {
    fill: "none",
    stroke: String(color),
    strokeWidth: 1.5,
    strokeLinecap: "round",
    strokeLinejoin: "round",
    vectorEffect: "non-scaling-stroke",
  } as const
  return (
    <View
      data-slot="control-curve-mark"
      aria-hidden
      pointerEvents="none"
      className="cn-control-curve-mark shrink-0"
    >
      <Svg
        width="100%"
        height="100%"
        viewBox="-8 -30 116 160"
        preserveAspectRatio="none"
      >
        {path ? <Path d={path} {...line} /> : null}
        {points ? <Polyline points={points} {...line} /> : null}
      </Svg>
    </View>
  )
}

/** The colors an SVG takes as values, since its shapes take no class. */
function useCurveColors() {
  const { color: line } = useResolveClassNames("text-foreground")
  const { color: arm } = useResolveClassNames("text-muted-foreground/60")
  const { backgroundColor: guide } = useResolveClassNames("bg-border")
  return { line: String(line), arm: String(arm), guide: String(guide) }
}

const HANDLE_ACTIONS = [
  { name: "increment", label: "Later" },
  { name: "decrement", label: "Earlier" },
  { name: "raise", label: "Higher" },
  { name: "lower", label: "Lower" },
]

const HANDLE_MOVES: Partial<Record<string, readonly [number, number]>> = {
  increment: [0.05, 0],
  decrement: [-0.05, 0],
  raise: [0, 0.05],
  lower: [0, -0.05],
}

type Box = { x: number; y: number; width: number; height: number }

/** The curve and its two handles. A finger takes the nearer one. */
function EasingCurve({
  value,
  onValueChange,
  onValueCommitted,
}: EditorProps<EasingValue>) {
  const colors = useCurveColors()
  const box = React.useRef<Box>({ x: 0, y: 0, width: 1, height: 1 })
  const [x1, y1, x2, y2] = value
  // The handle a finger holds, and how far from its centre it took it.
  const held = React.useRef({ handle: 0 as 0 | 1, left: 0, top: 0 })
  const setHandle = (handle: 0 | 1, x: number, y: number) =>
    onValueChange(clampEasing(handle === 0 ? [x, y, x2, y2] : [x1, y1, x, y]))
  const getPoint = (handle: 0 | 1) => {
    const [x, y] = handle === 0 ? [x1, y1] : [x2, y2]
    return {
      left: box.current.x + x * box.current.width,
      top: box.current.y + getEasingTop(y) * box.current.height,
    }
  }
  const gesture = Gesture.Pan()
    .minDistance(0)
    .runOnJS(true)
    .onBegin((event) => {
      const [first, second] = [getPoint(0), getPoint(1)]
      const away = ({ left, top }: { left: number; top: number }) =>
        Math.hypot(event.x - left, event.y - top)
      const handle = away(first) <= away(second) ? 0 : 1
      const point = handle === 0 ? first : second
      held.current = {
        handle,
        left: point.left - event.x,
        top: point.top - event.y,
      }
    })
    .onChange((event) => {
      const { handle, left, top } = held.current
      const { x, y, width, height } = box.current
      setHandle(
        handle,
        (event.x + left - x) / width,
        getEasingHeight((event.y + top - y) / height)
      )
    })
    .onFinalize(onValueCommitted)
  return (
    <GestureDetector gesture={gesture}>
      <View
        data-slot="control-curve"
        className="cn-control-curve relative overflow-hidden"
      >
        <View
          className="cn-control-curve-plot absolute"
          onLayout={(event) => {
            box.current = event.nativeEvent.layout
          }}
        >
          <Svg
            width="100%"
            height="100%"
            viewBox={`0 ${-EASING_OVERSHOOT * 100} 100 ${100 + EASING_OVERSHOOT * 200}`}
            preserveAspectRatio="none"
          >
            <Path
              d="M0,100 H100 M0,0 H100"
              stroke={colors.guide}
              strokeWidth={1}
              vectorEffect="non-scaling-stroke"
            />
            <Path
              d={`M0,100 L${x1 * 100},${100 - y1 * 100} M100,0 L${x2 * 100},${100 - y2 * 100}`}
              stroke={colors.arm}
              strokeWidth={1}
              vectorEffect="non-scaling-stroke"
            />
            <Path
              d={getEasingPath(value)}
              fill="none"
              stroke={colors.line}
              strokeWidth={2}
              strokeLinecap="round"
              vectorEffect="non-scaling-stroke"
            />
          </Svg>
          {([0, 1] as const).map((handle) => {
            const [x, y] = handle === 0 ? [x1, y1] : [x2, y2]
            return (
              <View
                key={handle}
                data-slot="control-curve-handle"
                accessible
                accessibilityRole="adjustable"
                accessibilityLabel={
                  handle === 0 ? "First handle" : "Second handle"
                }
                accessibilityValue={{ text: `${x}, ${y}` }}
                accessibilityActions={HANDLE_ACTIONS}
                onAccessibilityAction={({ nativeEvent: { actionName } }) => {
                  const move = HANDLE_MOVES[actionName]
                  if (!move) return
                  setHandle(handle, x + move[0], y + move[1])
                  onValueCommitted()
                }}
                className="cn-control-curve-handle absolute"
                // A handle past the box waits at its edge, where it can be held.
                style={{
                  left: `${x * 100}%`,
                  top: `${getEasingTop(y) * 100}%`,
                }}
              />
            )
          })}
        </View>
      </View>
    </GestureDetector>
  )
}

const PRESET_OPTIONS = EASING_PRESETS.map(({ id, label }) => ({
  value: id,
  label,
}))

function EasingEditor(props: EditorProps<EasingValue>) {
  const { value, onValueChange, onValueCommitted } = props
  const draft = useControlDraft(value.join(", "), (text) => {
    const next = parseEasing(text)
    if (next) onValueChange(next)
    onValueCommitted()
  })
  return (
    <>
      <EasingCurve {...props} />
      <ControlSelect
        label="Preset"
        placeholder="Custom"
        options={PRESET_OPTIONS}
        value={getEasingPreset(value)?.id ?? null}
        onValueChange={(id) => {
          const preset = EASING_PRESETS.find((entry) => entry.id === id)
          if (preset) onValueChange(preset.value)
          onValueCommitted()
        }}
      />
      <ControlText
        label="Bezier"
        value={draft.text}
        onValueChange={draft.setDraft}
        onValueCommitted={draft.commitDraft}
      />
    </>
  )
}

type ControlEasingProps = ControlValueProps<EasingValue> &
  ControlRowOptions & { title?: string }

function ControlEasing(props: ControlEasingProps) {
  return renderInRow(EasingField, withTitle(props))
}

function EasingField({
  title = "Easing",
  ...props
}: Omit<ControlEasingProps, keyof ControlRowOptions>) {
  const control = useControl<EasingValue>(props)
  const value = control.value ?? DEFAULT_EASING
  const text = control.isMixed ? "Mixed" : getEasingName(value)
  return (
    <ControlPopup
      title={title}
      valueText={text}
      variant={control.variant}
      isDisabled={control.isDisabled || control.isReadOnly}
      isInvalid={control.isInvalid}
      trigger={
        <>
          <CurveMark path={getEasingPath(value)} />
          <Text
            numberOfLines={1}
            className="cn-control-trigger-text min-w-0 flex-1"
          >
            {text}
          </Text>
        </>
      }
    >
      <EasingEditor
        value={value}
        onValueChange={control.setValue}
        onValueCommitted={control.commit}
      />
    </ControlPopup>
  )
}

// MARK: Spring

function SpringEditor({
  value,
  onValueChange,
  onValueCommitted,
}: EditorProps<SpringValue>) {
  const colors = useCurveColors()
  const field = { slider: true, onValueCommitted }
  return (
    <>
      <View
        data-slot="control-curve"
        className={cn(
          "cn-control-curve cn-control-spring-curve relative overflow-hidden"
        )}
      >
        <Svg
          width="100%"
          height="100%"
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
        >
          <Path
            d="M0,38 H100"
            stroke={colors.guide}
            strokeWidth={1}
            vectorEffect="non-scaling-stroke"
          />
          <Polyline
            points={getSpringPoints(value)}
            fill="none"
            stroke={colors.line}
            strokeWidth={2}
            strokeLinejoin="round"
            vectorEffect="non-scaling-stroke"
          />
        </Svg>
        <Text className="cn-control-curve-caption absolute">
          {`Settles in ${getSpringCurve(value).seconds}s`}
        </Text>
      </View>
      <ControlNumber
        label="Stiffness"
        min={1}
        max={1000}
        value={value.stiffness}
        onValueChange={(stiffness) => onValueChange({ ...value, stiffness })}
        {...field}
      />
      <ControlNumber
        label="Damping"
        min={0}
        max={100}
        value={value.damping}
        onValueChange={(damping) => onValueChange({ ...value, damping })}
        {...field}
      />
      <ControlNumber
        label="Mass"
        min={0.1}
        max={5}
        step={0.1}
        value={value.mass}
        onValueChange={(mass) => onValueChange({ ...value, mass })}
        {...field}
      />
    </>
  )
}

type ControlSpringProps = ControlValueProps<SpringValue> &
  ControlRowOptions & { title?: string }

function ControlSpring(props: ControlSpringProps) {
  return renderInRow(SpringField, withTitle(props))
}

function SpringField({
  title = "Spring",
  ...props
}: Omit<ControlSpringProps, keyof ControlRowOptions>) {
  const control = useControl<SpringValue>(props)
  const value = control.value ?? DEFAULT_SPRING
  const text = control.isMixed ? "Mixed" : getSpringLabel(value)
  return (
    <ControlPopup
      title={title}
      valueText={text}
      variant={control.variant}
      isDisabled={control.isDisabled || control.isReadOnly}
      isInvalid={control.isInvalid}
      trigger={
        <>
          <CurveMark points={getSpringPoints(value)} />
          <Text
            numberOfLines={1}
            className="cn-control-trigger-text min-w-0 flex-1 tabular-nums"
          >
            {text}
          </Text>
        </>
      }
    >
      <SpringEditor
        value={value}
        onValueChange={control.setValue}
        onValueCommitted={control.commit}
      />
    </ControlPopup>
  )
}

// MARK: Transition

const TRANSITION_OPTIONS = [
  { value: "ease", label: "Ease" },
  { value: "spring", label: "Spring" },
]

type ControlTransitionProps = ControlValueProps<TransitionValue> &
  ControlRowOptions & { title?: string }

/** An easing with a duration, or a spring; either can wait first. */
function ControlTransition(props: ControlTransitionProps) {
  return renderInRow(TransitionField, withTitle(props))
}

function TransitionField({
  title = "Transition",
  ...props
}: Omit<ControlTransitionProps, keyof ControlRowOptions>) {
  const control = useControl<TransitionValue>(props)
  const value = control.value ?? DEFAULT_TRANSITION
  const text = control.isMixed ? "Mixed" : getTransitionLabel(value)
  return (
    <ControlPopup
      title={title}
      valueText={text}
      variant={control.variant}
      isDisabled={control.isDisabled || control.isReadOnly}
      isInvalid={control.isInvalid}
      trigger={
        <>
          {value.type === "spring" ? (
            <CurveMark points={getSpringPoints(value.spring)} />
          ) : (
            <CurveMark path={getEasingPath(value.ease)} />
          )}
          <Text
            numberOfLines={1}
            className="cn-control-trigger-text min-w-0 flex-1"
          >
            {text}
          </Text>
        </>
      }
    >
      <View className="cn-control-popup-item flex-row">
        <ControlSegmented
          aria-label="Type"
          options={TRANSITION_OPTIONS}
          value={value.type}
          onValueChange={(type) => {
            if (type === value.type) return
            control.choose(
              type === "spring"
                ? { type, delay: value.delay, spring: DEFAULT_SPRING }
                : { ...DEFAULT_TRANSITION, delay: value.delay }
            )
          }}
        />
      </View>
      {value.type === "spring" ? (
        <SpringEditor
          value={value.spring}
          onValueChange={(spring) => control.setValue({ ...value, spring })}
          onValueCommitted={control.commit}
        />
      ) : (
        <>
          <EasingEditor
            value={value.ease}
            onValueChange={(ease) => control.setValue({ ...value, ease })}
            onValueCommitted={control.commit}
          />
          <ControlNumber
            label="Duration"
            slider
            min={0}
            max={5}
            step={0.05}
            unit="s"
            value={value.duration}
            onValueChange={(duration) =>
              control.setValue({ ...value, duration })
            }
            onValueCommitted={control.commit}
          />
        </>
      )}
      <ControlNumber
        label="Delay"
        slider
        min={0}
        max={5}
        step={0.05}
        unit="s"
        value={value.delay}
        onValueChange={(delay) => control.setValue({ ...value, delay })}
        onValueCommitted={control.commit}
      />
    </ControlPopup>
  )
}

export {
  ControlEasing,
  ControlSpring,
  ControlTransition,
  type ControlEasingProps,
  type ControlSpringProps,
  type ControlTransitionProps,
}
