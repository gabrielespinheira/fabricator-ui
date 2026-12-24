"use client"

// How something moves: an easing curve with handles to pull, a spring, and a
// whole transition that is one or the other.
import * as React from "react"

import {
  type ControlValueProps,
  useControl,
  useControlDraft,
} from "@/registry/bases/__base__/hooks/use-controls"
import {
  clampEasing,
  DEFAULT_EASING,
  DEFAULT_SPRING,
  DEFAULT_TRANSITION,
  EASING_OVERSHOOT,
  EASING_PRESETS,
  type EasingValue,
  formatEasing,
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
} from "@/registry/bases/__base__/lib/control-motion-model"
import {
  ControlPopup,
  type ControlRowOptions,
  renderInRow,
  withTitle,
} from "@/registry/bases/__base__/ui/control"
import {
  ControlSegmented,
  ControlSelect,
} from "@/registry/bases/__base__/ui/control-choice"
import { ControlNumber } from "@/registry/bases/__base__/ui/control-number"
import { ControlText } from "@/registry/bases/__base__/ui/control-text"

type EditorProps<T> = {
  value: T
  onValueChange: (value: T) => void
  onValueCommitted: () => void
}

function CurveMark({ children }: { children: React.ReactNode }) {
  return (
    <span
      aria-hidden
      data-slot="control-curve-mark"
      className="cn-control-mark relative flex shrink-0 items-center justify-center"
    >
      <svg
        viewBox="-8 -30 116 160"
        preserveAspectRatio="none"
        className="size-full"
        fill="none"
      >
        {children}
      </svg>
    </span>
  )
}

const CURVE_KEYS: Partial<Record<string, readonly [number, number]>> = {
  ArrowLeft: [-0.01, 0],
  ArrowRight: [0.01, 0],
  ArrowUp: [0, 0.01],
  ArrowDown: [0, -0.01],
}

/** The curve and its two handles. */
function EasingCurve({
  value,
  onValueChange,
  onValueCommitted,
}: EditorProps<EasingValue>) {
  const box = React.useRef<HTMLDivElement>(null)
  const [held, setHeld] = React.useState<0 | 1 | null>(null)
  const [x1, y1, x2, y2] = value
  const setHandle = (handle: 0 | 1, x: number, y: number) =>
    onValueChange(clampEasing(handle === 0 ? [x, y, x2, y2] : [x1, y1, x, y]))
  const release = () => {
    if (held === null) return
    setHeld(null)
    onValueCommitted()
  }
  return (
    <div className="cn-control-curve relative touch-none select-none">
      <div
        ref={box}
        data-slot="control-curve"
        className="cn-control-curve-plot absolute"
        onPointerMove={(event) => {
          const area = box.current?.getBoundingClientRect()
          if (held === null || !area) return
          setHandle(
            held,
            (event.clientX - area.left) / area.width,
            getEasingHeight((event.clientY - area.top) / area.height)
          )
        }}
        onPointerUp={release}
        onPointerCancel={release}
      >
        <svg
          aria-hidden
          viewBox={`0 ${-EASING_OVERSHOOT * 100} 100 ${100 + EASING_OVERSHOOT * 200}`}
          preserveAspectRatio="none"
          className="absolute inset-0 size-full overflow-visible"
          fill="none"
        >
          <path
            d="M0,100 H100 M0,0 H100"
            className="cn-control-curve-guide"
            vectorEffect="non-scaling-stroke"
          />
          <path
            d={`M0,100 L${x1 * 100},${100 - y1 * 100} M100,0 L${x2 * 100},${100 - y2 * 100}`}
            className="cn-control-curve-arm"
            vectorEffect="non-scaling-stroke"
          />
          <path
            d={getEasingPath(value)}
            className="cn-control-curve-line"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
        {([0, 1] as const).map((handle) => {
          const [x, y] = handle === 0 ? [x1, y1] : [x2, y2]
          return (
            <button
              key={handle}
              type="button"
              role="slider"
              data-slot="control-curve-handle"
              aria-label={handle === 0 ? "First handle" : "Second handle"}
              aria-valuemin={0}
              aria-valuemax={1}
              aria-valuenow={x}
              aria-valuetext={`${x}, ${y}`}
              className="cn-control-curve-handle absolute outline-none"
              // A handle past the box waits at its edge, where it can be held.
              style={{ left: `${x * 100}%`, top: `${getEasingTop(y) * 100}%` }}
              onPointerDown={(event) => {
                if (event.button !== 0) return
                event.currentTarget.setPointerCapture(event.pointerId)
                setHeld(handle)
              }}
              onKeyDown={(event) => {
                const move = CURVE_KEYS[event.key]
                if (!move) return
                event.preventDefault()
                const by = event.shiftKey ? 10 : 1
                setHandle(handle, x + move[0] * by, y + move[1] * by)
              }}
              onKeyUp={onValueCommitted}
            />
          )
        })}
      </div>
    </div>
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
  return (
    <ControlPopup
      title={title}
      variant={control.variant}
      isDisabled={control.isDisabled || control.isReadOnly}
      isInvalid={control.isInvalid}
      labelProps={control.labelProps}
      trigger={
        <>
          <CurveMark>
            <path
              d={getEasingPath(value)}
              className="cn-control-mark-line"
              vectorEffect="non-scaling-stroke"
            />
          </CurveMark>
          <span
            title={formatEasing(value)}
            className="cn-control-trigger-text min-w-0 flex-1 truncate"
          >
            {control.isMixed ? "Mixed" : getEasingName(value)}
          </span>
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
  const field = { slider: true, onValueCommitted }
  return (
    <>
      <div
        data-slot="control-curve"
        className="cn-control-curve cn-control-spring-curve relative"
      >
        <svg
          aria-hidden
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          className="absolute inset-0 size-full overflow-visible"
          fill="none"
        >
          <path
            d="M0,38 H100"
            className="cn-control-curve-guide"
            vectorEffect="non-scaling-stroke"
          />
          <polyline
            points={getSpringPoints(value)}
            className="cn-control-curve-line"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
        <span className="cn-control-curve-caption absolute">
          Settles in {getSpringCurve(value).seconds}s
        </span>
      </div>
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

function SpringMark({ value }: { value: SpringValue }) {
  return (
    <CurveMark>
      <polyline
        points={getSpringPoints(value)}
        className="cn-control-mark-line"
        vectorEffect="non-scaling-stroke"
      />
    </CurveMark>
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
  return (
    <ControlPopup
      title={title}
      variant={control.variant}
      isDisabled={control.isDisabled || control.isReadOnly}
      isInvalid={control.isInvalid}
      labelProps={control.labelProps}
      trigger={
        <>
          <SpringMark value={value} />
          <span className="cn-control-trigger-text min-w-0 flex-1 truncate tabular-nums">
            {control.isMixed ? "Mixed" : getSpringLabel(value)}
          </span>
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
  return (
    <ControlPopup
      title={title}
      variant={control.variant}
      isDisabled={control.isDisabled || control.isReadOnly}
      isInvalid={control.isInvalid}
      labelProps={control.labelProps}
      trigger={
        <>
          {value.type === "spring" ? (
            <SpringMark value={value.spring} />
          ) : (
            <CurveMark>
              <path
                d={getEasingPath(value.ease)}
                className="cn-control-mark-line"
                vectorEffect="non-scaling-stroke"
              />
            </CurveMark>
          )}
          <span className="cn-control-trigger-text min-w-0 flex-1 truncate">
            {control.isMixed ? "Mixed" : getTransitionLabel(value)}
          </span>
        </>
      }
    >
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
