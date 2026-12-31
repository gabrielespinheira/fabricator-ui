import * as React from "react"
import { useComposedRefs } from "@rn-primitives/hooks"
import { cva } from "class-variance-authority"
import { cn } from "cn"
import {
  type LayoutChangeEvent,
  TextInput,
  type TextInputProps,
  type TextStyle,
  useWindowDimensions,
  View,
} from "react-native"
import Animated, {
  ReduceMotion,
  runOnJS,
  type SharedValue,
  useAnimatedProps,
  useAnimatedStyle,
  useFrameCallback,
  useSharedValue,
  withTiming,
} from "react-native-reanimated"
import Svg, { Circle, G, Path, Rect } from "react-native-svg"
import { useResolveClassNames } from "uniwind"

import {
  BLUEPRINT_GEOMETRY,
  BLUEPRINT_HOLD,
  BLUEPRINT_STAGGER,
  getBlueprintDuration,
  getBlueprintFrame,
  getBlueprintLength,
  getOverlayInsets,
} from "@/registry/fabricator/shared/lib/blueprint-model"
import {
  BLUEPRINT_FIELD_LEVELS,
  type BlueprintClock,
  type BlueprintDrawing,
  type BlueprintHostNode,
  type BlueprintInsets,
  type BlueprintMeasurement,
  type BlueprintScene,
  type BlueprintStroke,
  buildBlueprintDrawing,
  getBlueprintScene,
  isBlueprintInView,
  measureBlueprintContent,
  stepBlueprintClock,
} from "@/registry/native/lib/blueprint-native-model"
import { useMotion } from "@/registry/native/lib/motion"
import { renderTextChildren } from "@/registry/native/ui/text"

// Blueprint: wraps a component and sketches it into place. It measures what
// it wraps (the frame, boxes, text lines, small icons), draws a construction
// overlay from that (dot field, guides, a dotted outline with a size and a
// clock, each part traced under a reticle) and fades the real content in as
// the drawing clears. The timeline is blueprint-model, as on the website;
// every time is a multiple of the reveal motion role, so the speed and the
// motion scale retime it. Reduce Motion skips the drawing and keeps a plain
// fade.
//
// React Native reads what it wraps through its DOM-like host tree
// (getBoundingClientRect, children, textContent: blueprint-native-model) and
// draws it with one react-native-svg drawing. The clock runs in a frame
// callback on the UI thread, and every mark follows it through animated
// props: nothing renders React per frame. Strokes keep one dash array and
// move only their offset; the dot field is a few paths, one per shade, in
// place of the website's canvas; labels change text on the UI thread.
//
// The overlay sits under the content, so the content covers the drawing as
// it fades in. It is decoration and hidden from assistive technology; the
// content stays in the tree the whole time.

type BlueprintTrigger = "mount" | "view"

type BlueprintState = "idle" | "playing" | "done"

type ViewRef = React.ComponentRef<typeof View>

/** Far above and below: a scroll view adds no scrollbar for overflow. */
const UNBOUNDED = 1e7
/** The website's labels: 0.85 of the 11pt step, small ones 0.85 of that. */
const LABEL_SCALE = 0.85
/** Wide enough for any label; anchored at its start or its end. */
const LABEL_WIDTH = 240
/** An SVG text's y is its baseline: this far below the label's top, in em. */
const LABEL_BASELINE_EM = 0.95

const AnimatedCircle = Animated.createAnimatedComponent(Circle)
const AnimatedG = Animated.createAnimatedComponent(G)
const AnimatedPath = Animated.createAnimatedComponent(Path)
const AnimatedRect = Animated.createAnimatedComponent(Rect)
const AnimatedTextInput = Animated.createAnimatedComponent(TextInput)

// Resolved for each mark's colour: an SVG part takes no class.
const blueprintInkVariants = cva("cn-blueprint-ink")
const blueprintPenVariants = cva("cn-blueprint-pen")
const blueprintHandleVariants = cva("cn-blueprint-handle")
const blueprintLabelVariants = cva("cn-blueprint-label-text")

const STROKE_SLOTS = {
  guide: { "data-slot": "blueprint-guide" },
  wire: { "data-slot": "blueprint-wire" },
} as const

let nextSeed = 1

function toColor(value: unknown) {
  return typeof value === "string" ? value : undefined
}

/**
 * Plays once it scrolls into view. React Native has no observer for a view
 * inside any scroller, so it measures itself a few times a second until it
 * is a little way into the screen, then stops.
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
        if (isDone || !isBlueprintInView(y, viewHeight, height)) return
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

type SceneValue = SharedValue<BlueprintScene | null>

/** One shade of the dot field: every dot at this opacity, in one path. */
function BlueprintFieldShade({
  scene,
  index,
  color,
}: {
  scene: SceneValue
  index: number
  color: string | undefined
}) {
  const animatedProps = useAnimatedProps(() => ({
    d: scene.value?.field[index] ?? "M0 0",
  }))
  return (
    <AnimatedPath
      fill={color}
      fillOpacity={
        ((index % BLUEPRINT_FIELD_LEVELS) + 1) / BLUEPRINT_FIELD_LEVELS
      }
      animatedProps={animatedProps}
    />
  )
}

function BlueprintProbe({
  scene,
  color,
}: {
  scene: SceneValue
  color: string | undefined
}) {
  const animatedProps = useAnimatedProps(() => ({
    d: scene.value?.probe.d ?? "M0 0",
    opacity: scene.value?.probe.opacity ?? 0,
  }))
  return (
    <AnimatedPath
      data-slot="blueprint-probe"
      fill="none"
      stroke={color}
      strokeWidth={1}
      strokeDasharray={[2, 4]}
      animatedProps={animatedProps}
    />
  )
}

/** A dotted stroke: its dots fixed, the offset moving to show them. */
function BlueprintStrokePath({
  scene,
  id,
  stroke,
  color,
}: {
  scene: SceneValue
  id: number
  stroke: BlueprintStroke
  color: string | undefined
}) {
  const hidden = stroke.length + stroke.gap
  const animatedProps = useAnimatedProps(() => ({
    opacity: scene.value?.opacity[id] ?? 0,
    strokeDashoffset: scene.value?.offset[id] ?? hidden,
  }))
  return (
    <AnimatedPath
      {...STROKE_SLOTS[stroke.kind]}
      d={stroke.d}
      fill="none"
      stroke={color}
      strokeWidth={stroke.width}
      strokeLinecap="round"
      strokeDasharray={stroke.dashes}
      animatedProps={animatedProps}
    />
  )
}

/** The pen: on the last dot drawn while the stroke draws. */
function BlueprintHead({
  scene,
  id,
  radius,
  color,
}: {
  scene: SceneValue
  id: number
  radius: number
  color: string | undefined
}) {
  const animatedProps = useAnimatedProps(() => {
    const heads = scene.value?.heads
    return {
      cx: heads?.[id * 3] ?? 0,
      cy: heads?.[id * 3 + 1] ?? 0,
      opacity: heads?.[id * 3 + 2] ?? 0,
    }
  })
  return (
    <AnimatedCircle
      data-slot="blueprint-head"
      r={radius}
      fill={color}
      animatedProps={animatedProps}
    />
  )
}

/** A text line's end dots: the start once it draws, the end once it's done. */
function BlueprintCap({
  scene,
  id,
  end,
  x,
  y,
  color,
}: {
  scene: SceneValue
  id: number
  end: 0 | 1
  x: number
  y: number
  color: string | undefined
}) {
  const animatedProps = useAnimatedProps(() => ({
    opacity: scene.value?.caps[id * 2 + end] ?? 0,
  }))
  return (
    <AnimatedCircle
      data-slot="blueprint-head"
      cx={x}
      cy={y}
      r={1.7}
      fill={color}
      animatedProps={animatedProps}
    />
  )
}

function BlueprintMarks({
  scene,
  id,
  stroke,
  ink,
  pen,
}: {
  scene: SceneValue
  id: number
  stroke: BlueprintStroke
  ink: string | undefined
  pen: string | undefined
}) {
  const marks = (
    <>
      <BlueprintStrokePath scene={scene} id={id} stroke={stroke} color={ink} />
      {stroke.caps ? (
        <>
          <BlueprintCap
            scene={scene}
            id={id}
            end={0}
            x={stroke.caps[0]}
            y={stroke.caps[1]}
            color={pen}
          />
          <BlueprintCap
            scene={scene}
            id={id}
            end={1}
            x={stroke.caps[2]}
            y={stroke.caps[3]}
            color={pen}
          />
        </>
      ) : null}
      {stroke.head !== null ? (
        <BlueprintHead scene={scene} id={id} radius={stroke.head} color={pen} />
      ) : null}
    </>
  )
  // An icon's strokes draw in its own units, scaled into place.
  return stroke.transform ? <G transform={stroke.transform}>{marks}</G> : marks
}

/** A corner handle: a hollow square that pops from nothing. */
function BlueprintHandle({
  scene,
  index,
  x,
  y,
  size,
  fill,
  color,
}: {
  scene: SceneValue
  index: number
  x: number
  y: number
  size: number
  fill: string | undefined
  color: string | undefined
}) {
  const animatedProps = useAnimatedProps(() => {
    const scale = scene.value?.handles[index] ?? 0
    const side = size * scale
    return {
      x: x - side / 2,
      y: y - side / 2,
      width: side,
      height: side,
      strokeWidth: scale,
      opacity: scale > 0.01 ? 1 : 0,
    }
  })
  return (
    <AnimatedRect
      data-slot="blueprint-handle"
      fill={fill}
      stroke={color}
      animatedProps={animatedProps}
    />
  )
}

function BlueprintReticle({
  scene,
  color,
}: {
  scene: SceneValue
  color: string | undefined
}) {
  const animatedProps = useAnimatedProps(() => ({
    d: scene.value?.reticle.d ?? "M0 0",
    opacity: scene.value?.reticle.opacity ?? 0,
  }))
  return (
    <AnimatedPath
      data-slot="blueprint-reticle"
      fill="none"
      stroke={color}
      strokeWidth={1.2}
      animatedProps={animatedProps}
    />
  )
}

function BlueprintWire({
  scene,
  children,
}: {
  scene: SceneValue
  children: React.ReactNode
}) {
  const animatedProps = useAnimatedProps(() => ({
    opacity: scene.value?.wireOpacity ?? 0,
  }))
  return (
    <AnimatedG data-slot="blueprint-wire-group" animatedProps={animatedProps}>
      {children}
    </AnimatedG>
  )
}

/**
 * A label: the size and clock, the reticle's tag, the pen's readout or a
 * key's size. Its text changes every frame, so it's a read-only text input
 * whose text the UI thread sets, as an SVG text's can't be.
 */
function BlueprintLabel({
  scene,
  index,
  origin,
  isEnd = false,
  fontSize,
  textStyle,
}: {
  scene: SceneValue
  index: number
  origin: { x: number; y: number }
  isEnd?: boolean
  fontSize: number
  textStyle: TextStyle
}) {
  const animatedProps = useAnimatedProps(
    () =>
      ({
        text: scene.value?.labels[index]?.text ?? "",
      }) as Partial<TextInputProps>
  )
  const animatedStyle = useAnimatedStyle(() => {
    const label = scene.value?.labels[index]
    if (!label) return { opacity: 0 }
    return {
      opacity: label.opacity,
      transform: [
        { translateX: label.x - origin.x - (isEnd ? LABEL_WIDTH : 0) },
        { translateY: label.y - origin.y - fontSize * LABEL_BASELINE_EM },
      ],
    }
  })
  return (
    <AnimatedTextInput
      data-slot="blueprint-label"
      data-size={index === 0 ? undefined : "sm"}
      editable={false}
      caretHidden
      contextMenuHidden
      scrollEnabled={false}
      defaultValue=""
      style={[
        textStyle,
        {
          position: "absolute",
          left: 0,
          top: 0,
          width: LABEL_WIDTH,
          height: Math.ceil(fontSize * 1.3),
          margin: 0,
          padding: 0,
          fontSize,
          lineHeight: Math.ceil(fontSize * 1.3),
          textAlign: isEnd ? "right" : "left",
          includeFontPadding: false,
          pointerEvents: "none",
        },
        animatedStyle,
      ]}
      animatedProps={animatedProps}
    />
  )
}

function BlueprintOverlay({
  drawing,
  scene,
}: {
  drawing: BlueprintDrawing
  scene: SceneValue
}) {
  const ink = toColor(useResolveClassNames(blueprintInkVariants()).color)
  const pen = toColor(useResolveClassNames(blueprintPenVariants()).color)
  const handleFill = toColor(
    useResolveClassNames(blueprintHandleVariants()).color
  )
  const label = useResolveClassNames(blueprintLabelVariants())
  const baseSize =
    (typeof label.fontSize === "number" ? label.fontSize : 11) * LABEL_SCALE
  const textStyle: TextStyle = {
    color: toColor(label.color),
    fontFamily: toColor(label.fontFamily),
  }
  const overlayStyle = useAnimatedStyle(() => ({
    opacity: scene.value?.overlayOpacity ?? 0,
  }))
  const { box } = drawing
  const wire = new Set([...drawing.outline, ...drawing.partStrokes.flat()])
  const keyGuides = drawing.keys.flatMap((key) => key.guides)
  const shades = Array.from(
    { length: 2 * BLUEPRINT_FIELD_LEVELS },
    (_, index) => index
  )
  return (
    <Animated.View
      data-slot="blueprint-overlay"
      pointerEvents="none"
      aria-hidden
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      className="cn-blueprint-overlay absolute"
      style={[
        { left: box.x, top: box.y, width: box.width, height: box.height },
        overlayStyle,
      ]}
    >
      <Svg
        width={box.width}
        height={box.height}
        viewBox={`${box.x} ${box.y} ${box.width} ${box.height}`}
        style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}
      >
        <G data-slot="blueprint-field">
          {shades.map((index) => (
            <BlueprintFieldShade
              key={index}
              scene={scene}
              index={index}
              color={index < BLUEPRINT_FIELD_LEVELS ? ink : pen}
            />
          ))}
        </G>
        <BlueprintProbe scene={scene} color={ink} />
        {drawing.guides.map((id) => (
          <BlueprintMarks
            key={id}
            scene={scene}
            id={id}
            stroke={drawing.strokes[id]!}
            ink={ink}
            pen={pen}
          />
        ))}
        <BlueprintWire scene={scene}>
          {drawing.strokes.map((stroke, id) =>
            wire.has(id) ? (
              <BlueprintMarks
                key={id}
                scene={scene}
                id={id}
                stroke={stroke}
                ink={ink}
                pen={pen}
              />
            ) : null
          )}
        </BlueprintWire>
        {keyGuides.map((id) => (
          <BlueprintMarks
            key={id}
            scene={scene}
            id={id}
            stroke={drawing.strokes[id]!}
            ink={ink}
            pen={pen}
          />
        ))}
        <BlueprintReticle scene={scene} color={pen} />
        {drawing.handles.map((handle, index) => (
          <BlueprintHandle
            key={index}
            scene={scene}
            index={index}
            x={handle.x}
            y={handle.y}
            size={handle.size}
            fill={handleFill}
            color={pen}
          />
        ))}
      </Svg>
      <BlueprintLabel
        scene={scene}
        index={0}
        origin={box}
        fontSize={baseSize}
        textStyle={textStyle}
      />
      <BlueprintLabel
        scene={scene}
        index={1}
        origin={box}
        fontSize={baseSize * LABEL_SCALE}
        textStyle={textStyle}
      />
      <BlueprintLabel
        scene={scene}
        index={2}
        origin={box}
        fontSize={baseSize * LABEL_SCALE}
        textStyle={textStyle}
      />
      {drawing.keys.map((key, index) => (
        <BlueprintLabel
          key={key.part}
          scene={scene}
          index={3 + index}
          origin={box}
          isEnd
          fontSize={baseSize * LABEL_SCALE}
          textStyle={textStyle}
        />
      ))}
    </Animated.View>
  )
}

type BlueprintGroupContextValue = {
  isPlaying: boolean
  register: (id: string) => () => void
  getOrder: (id: string) => number
}

const BlueprintGroupContext =
  React.createContext<BlueprintGroupContextValue | null>(null)

function BlueprintGroup({
  trigger = "view",
  className,
  ref,
  ...props
}: React.ComponentProps<typeof View> & {
  className?: string
  /** When the set plays: once in view, or as soon as it's on the screen. */
  trigger?: BlueprintTrigger
}) {
  const innerRef = React.useRef<ViewRef>(null)
  const composedRef = useComposedRefs(innerRef, ref)
  const [isPlaying, setIsPlaying] = React.useState(false)
  const start = React.useCallback(() => setIsPlaying(true), [])
  // Members register as they mount, so their order is the order they render
  // in, as the website's document order.
  const members = React.useRef<string[]>([])
  const register = React.useCallback((id: string) => {
    members.current.push(id)
    return () => {
      members.current = members.current.filter((member) => member !== id)
    }
  }, [])
  const getOrder = React.useCallback(
    (id: string) => Math.max(0, members.current.indexOf(id)),
    []
  )
  React.useEffect(() => {
    if (trigger === "mount") start()
  }, [trigger, start])
  useInViewOnce(innerRef, trigger === "view" && !isPlaying, start)
  const value = React.useMemo(
    () => ({ isPlaying, register, getOrder }),
    [isPlaying, register, getOrder]
  )
  return (
    <BlueprintGroupContext value={value}>
      <View
        ref={composedRef}
        data-slot="blueprint-group"
        data-state={isPlaying ? "playing" : "idle"}
        collapsable={false}
        className={className}
        {...props}
      />
    </BlueprintGroupContext>
  )
}

function Blueprint({
  trigger = "view",
  order,
  loading = false,
  onComplete,
  className,
  children,
  ref,
  ...props
}: React.ComponentProps<typeof View> & {
  className?: string
  /** When it plays: once in view, or as soon as it's on the screen. Inside a BlueprintGroup, the group's trigger applies. */
  trigger?: BlueprintTrigger
  /** Its place in a set that plays in turn: each starts a beat after the last. Inside a BlueprintGroup, its position in the group. */
  order?: number
  /** Holds the finished sketch, scanning, until the content is ready, then reveals it. */
  loading?: boolean
  /** Called once the content stands alone. */
  onComplete?: () => void
}) {
  const group = React.use(BlueprintGroupContext)
  const id = React.useId()
  const rootRef = React.useRef<ViewRef>(null)
  const composedRef = useComposedRefs(rootRef, ref)
  const contentRef =
    React.useRef<React.ComponentRef<typeof Animated.View>>(null)
  const [state, setState] = React.useState<BlueprintState>("idle")
  const [drawing, setDrawing] = React.useState<BlueprintDrawing | null>(null)
  const motion = useMotion("reveal")
  const { width: windowWidth } = useWindowDimensions()

  const duration = getBlueprintDuration(`${motion.enterMs}ms`, "1")
  const isSkipped = !duration || motion.isReduced
  const latest = React.useRef({
    onComplete,
    duration,
    isSkipped,
    windowWidth,
    getOrder: group?.getOrder,
    state,
  })
  // Before the effects below read it.
  React.useLayoutEffect(() => {
    latest.current = {
      onComplete,
      duration,
      isSkipped,
      windowWidth,
      getOrder: group?.getOrder,
      state,
    }
  })

  const register = group?.register
  React.useLayoutEffect(() => register?.(id), [register, id])

  const start = React.useCallback(
    () => setState((current) => (current === "idle" ? "playing" : current)),
    []
  )
  const isGrouped = group !== null
  React.useEffect(() => {
    if (!isGrouped && trigger === "mount") start()
  }, [isGrouped, trigger, start])
  useInViewOnce(
    rootRef,
    !isGrouped && trigger === "view" && state === "idle",
    start
  )
  const isGroupPlaying = group?.isPlaying ?? false
  React.useEffect(() => {
    if (isGroupPlaying) start()
  }, [isGroupPlaying, start])

  const scene = useSharedValue<BlueprintScene | null>(null)
  const drawingValue = useSharedValue<BlueprintDrawing | null>(null)
  const clock = useSharedValue<BlueprintClock>({
    clock: null,
    timeline: 0,
    holdElapsed: null,
  })
  const timing = useSharedValue({ duration: 0, delay: 0, holdAt: 0, length: 0 })
  const isLoading = useSharedValue(loading)
  const isFinished = useSharedValue(false)
  const contentOpacity = useSharedValue(0)
  React.useEffect(() => {
    isLoading.set(loading)
  }, [isLoading, loading])

  const isDone = React.useRef(false)
  const finish = React.useCallback(() => {
    if (isDone.current) return
    isDone.current = true
    setState("done")
    latest.current.onComplete?.()
  }, [])

  // The sketch keeps its own clock, from its first frame, on the UI thread.
  const frameCallback = useFrameCallback((info) => {
    const current = drawingValue.get()
    if (!current || isFinished.get()) return
    const time = timing.get()
    const next = stepBlueprintClock(
      clock.get(),
      info.timeSincePreviousFrame ?? 0,
      time,
      isLoading.get()
    )
    clock.set(next)
    const frame = getBlueprintFrame(
      next.timeline / time.duration,
      Math.max(0, (next.clock ?? 0) - time.delay),
      time.duration
    )
    const nextScene = getBlueprintScene(current, frame, next.holdElapsed)
    scene.set(nextScene)
    contentOpacity.set(nextScene.contentOpacity)
    if (next.timeline >= time.length) {
      isFinished.set(true)
      runOnJS(finish)()
    }
  }, false)

  // Measured once it plays, and again if its layout changes mid-sketch
  // (fonts arrive, a container settles, the data lands while it holds); the
  // clock carries on.
  const layout = React.useRef({ width: 0, height: 0 })
  const measured = React.useRef<{ width: number; height: number } | null>(null)
  const seed = React.useRef(0)
  const measure = React.useCallback(() => {
    const content: BlueprintHostNode | null = contentRef.current
    if (!content) return
    const { margin } = BLUEPRINT_GEOMETRY
    let measurement: BlueprintMeasurement
    let insets: BlueprintInsets = {
      left: margin,
      top: margin,
      right: margin,
      bottom: margin,
    }
    if (typeof content.getBoundingClientRect === "function") {
      measurement = measureBlueprintContent(content)
      const rect = content.getBoundingClientRect()
      // The drawing reaches past the element only as far as the screen's
      // sides: past them it would never show.
      const room = getOverlayInsets(
        {
          x: rect.left ?? rect.x ?? 0,
          y: rect.top ?? rect.y ?? 0,
          width: rect.width,
          height: rect.height,
        },
        {
          x: 0,
          y: -UNBOUNDED,
          width: latest.current.windowWidth,
          height: 2 * UNBOUNDED,
        },
        margin * measurement.scale
      )
      insets = {
        left: room.left / measurement.scale,
        top: room.top / measurement.scale,
        right: room.right / measurement.scale,
        bottom: room.bottom / measurement.scale,
      }
    } else {
      // Without the host tree's layout (React Native before 0.82), the
      // frame alone, from onLayout.
      measurement = { scale: 1, radius: 0, parts: [], ...layout.current }
    }
    if (!measurement.width || !measurement.height) return
    measured.current = {
      width: measurement.width,
      height: measurement.height,
    }
    const next = buildBlueprintDrawing(measurement, insets, seed.current)
    drawingValue.set(next)
    setDrawing(next)
  }, [drawingValue])

  React.useLayoutEffect(() => {
    if (state !== "playing") return
    const { duration: length, isSkipped: skip, getOrder } = latest.current
    if (skip) {
      finish()
      return
    }
    seed.current = nextSeed++
    timing.set({
      duration: length,
      delay: (order ?? getOrder?.(id) ?? 0) * BLUEPRINT_STAGGER * length,
      holdAt: BLUEPRINT_HOLD * length,
      length: getBlueprintLength(length),
    })
    clock.set({ clock: null, timeline: 0, holdElapsed: null })
    isFinished.set(false)
    measure()
  }, [state, order, id, finish, measure, timing, clock, isFinished])

  React.useEffect(() => {
    if (state === "playing" && drawing) {
      frameCallback.setActive(true)
      return () => frameCallback.setActive(false)
    }
  }, [state, drawing, frameCallback])

  // Done, the content fades to full on the reveal timing: after a sketch it
  // is there already; under Reduce Motion this is the whole entrance.
  React.useEffect(() => {
    if (state !== "done") return
    contentOpacity.set(
      withTiming(1, {
        duration: motion.isOff ? 0 : motion.enterMs,
        easing: motion.enterEasing,
        reduceMotion: ReduceMotion.Never,
      })
    )
  }, [state, contentOpacity, motion.isOff, motion.enterMs, motion.enterEasing])

  const onContentLayout = React.useCallback(
    (event: LayoutChangeEvent) => {
      const { width, height } = event.nativeEvent.layout
      layout.current = { width, height }
      if (latest.current.state !== "playing") return
      const last = measured.current
      if (
        last &&
        Math.abs(width - last.width) < 1 &&
        Math.abs(height - last.height) < 1
      ) {
        return
      }
      measure()
    },
    [measure]
  )

  const contentStyle = useAnimatedStyle(() => ({
    opacity: contentOpacity.get(),
  }))

  return (
    <View
      ref={composedRef}
      data-slot="blueprint"
      data-state={state}
      aria-busy={loading && state !== "done" ? true : undefined}
      collapsable={false}
      className={cn("cn-blueprint relative", className)}
      {...props}
    >
      {state !== "done" && drawing ? (
        <BlueprintOverlay drawing={drawing} scene={scene} />
      ) : null}
      <Animated.View
        ref={contentRef}
        data-slot="blueprint-content"
        data-state={state}
        collapsable={false}
        className="cn-blueprint-content relative"
        style={contentStyle}
        onLayout={onContentLayout}
      >
        {renderTextChildren(children)}
      </Animated.View>
    </View>
  )
}

export { Blueprint, BlueprintGroup, type BlueprintTrigger }
