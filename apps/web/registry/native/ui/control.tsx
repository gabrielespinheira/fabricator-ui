// One row of a Controls panel: a label on the left, its controls on the right,
// and the group that folds rows away. Every value control draws this row by
// itself when it's given a `label`; write the row out to put several controls
// in it, or one of your own.
import * as React from "react"
import {
  ChevronRightIcon,
  IconProvider,
  RotateCcwIcon,
} from "@fabricator-ui/icons-react-native"
import { cva } from "class-variance-authority"
import { cn } from "cn"
import {
  type DimensionValue,
  Pressable,
  type TextInput,
  useWindowDimensions,
  View,
} from "react-native"
import { Gesture, GestureDetector } from "react-native-gesture-handler"
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated"

import {
  ControlGroupsContext,
  ControlRowContext,
  type ControlRowProps,
  ControlsContext,
  ControlScopeContext,
  type ControlScrub,
  type ControlsVariant,
  useControlRow,
  useControlsContext,
  useControlsSearch,
} from "@/registry/fabricator/shared/hooks/use-controls"
import { isSameProps } from "@/registry/fabricator/shared/lib/controls-model"
import { TABLET_MIN_WIDTH } from "@/registry/native/lib/density-scale"
import { useFeedback } from "@/registry/native/lib/feedback"
import { useFieldFrame } from "@/registry/native/lib/field-frame"
import { FieldContext } from "@/registry/native/lib/field-model"
import { useMarkIcon } from "@/registry/native/lib/icon-stroke"
import { useMotion, usePressScale } from "@/registry/native/lib/motion"
import { PressWash } from "@/registry/native/lib/press-wash"
import { SheetSurfaceScrollView } from "@/registry/native/lib/sheet-surface"
import { DisclosurePanel } from "@/registry/native/ui/collapsible"
import { Drawer, DrawerContent, DrawerTitle } from "@/registry/native/ui/drawer"
import {
  Popover,
  PopoverContent,
  PopoverTitle,
  PopoverTrigger,
} from "@/registry/native/ui/popover"
import { Skeleton } from "@/registry/native/ui/skeleton"
import { renderTextChildren, Text, TextStyle } from "@/registry/native/ui/text"

type ControlRowOptions = Omit<
  ControlRowProps,
  "name" | "disabled" | "readOnly"
> & {
  label?: React.ReactNode
  /** A line under the control. */
  description?: React.ReactNode
  /** What is wrong with the value. Marks the row invalid. */
  error?: React.ReactNode
  /** A small button in the gutter before the label. The panel needs `gutter`. */
  action?: React.ReactNode
  /** Buttons after the control. */
  actions?: React.ReactNode
  /** The label beside its control, or over it for tall ones. */
  layout?: "inline" | "stacked"
}

type ControlProps = Omit<React.ComponentProps<typeof View>, "children"> &
  ControlRowProps &
  ControlRowOptions & {
    /** The control inside says the label itself, so a screen reader skips it. */
    isLabelRead?: boolean
    children?: React.ReactNode
  }

type ControlsLayout = {
  labelWidth: DimensionValue
  hasGutter: boolean
  /** Too narrow for a label beside its control. */
  isNarrow: boolean
  /** Inside a popup, which has the padding rows bring elsewhere. */
  isFlush: boolean
}

const DEFAULT_LAYOUT: ControlsLayout = {
  labelWidth: "36%",
  hasGutter: false,
  isNarrow: false,
  isFlush: false,
}

const POPUP_LAYOUT: ControlsLayout = { ...DEFAULT_LAYOUT, isFlush: true }

/** What CSS variables and container queries say on the website. */
const ControlsLayoutContext =
  React.createContext<ControlsLayout>(DEFAULT_LAYOUT)

/** A row out of a search stays mounted, without its place. */
const HIDDEN = { display: "none" } as const

type FieldScope = NonNullable<React.ContextType<typeof FieldContext>>

const NO_MESSAGES: FieldScope["messages"] = []

const doNothing = () => {}

/**
 * The scope the row's controls join, as a Field's would be: a press on the
 * label reaches the first of them. Joining it renders nothing again.
 */
function useRowField(isInvalid: boolean, isDisabled: boolean) {
  const [controls] = React.useState(() => new Set<() => void>())
  return React.useMemo<FieldScope>(
    () => ({
      messages: NO_MESSAGES,
      registerMessage: () => doNothing,
      isInvalid,
      isDisabled,
      isChecked: false,
      setChecked: doNothing,
      activate: () => {
        const [first] = controls
        first?.()
      },
      register: (activate) => {
        controls.add(activate)
        return () => controls.delete(activate)
      },
    }),
    [controls, isInvalid, isDisabled]
  )
}

// A finger travels this far sideways before the drag starts, or this far down
// before it gives way to the page's scroll.
const SCRUB_START = 6
const SCRUB_FAIL = 10
// Pulled this far from the row, a drag takes small steps: Alt for a finger.
const SCRUB_FINE = 56

/**
 * Dragging sideways changes a number. What it drags is read when the drag
 * begins, and however fast the finger reports, it moves once a frame.
 */
function useScrubGesture(
  target: React.RefObject<ControlScrub | null>,
  isEnabled: boolean,
  onScrubbingChange: (isScrubbing: boolean) => void
) {
  const drag = React.useRef({
    isActive: false,
    origin: 0,
    travel: 0,
    isFine: false,
    frame: 0,
  })
  return React.useMemo(() => {
    const move = () => {
      const { origin, travel, isFine } = drag.current
      drag.current.frame = 0
      target.current?.move(travel - origin, { altKey: isFine })
    }
    return Gesture.Pan()
      .enabled(isEnabled)
      .runOnJS(true)
      .activeOffsetX([-SCRUB_START, SCRUB_START])
      .failOffsetY([-SCRUB_FAIL, SCRUB_FAIL])
      .onStart(({ translationX }) => {
        drag.current = {
          isActive: true,
          origin: translationX,
          travel: translationX,
          isFine: false,
          frame: 0,
        }
        target.current?.start()
        onScrubbingChange(true)
      })
      .onUpdate(({ translationX, translationY }) => {
        drag.current.travel = translationX
        drag.current.isFine = Math.abs(translationY) > SCRUB_FINE
        if (drag.current.frame === 0)
          drag.current.frame = requestAnimationFrame(move)
      })
      .onFinalize(() => {
        const { isActive, frame } = drag.current
        if (!isActive) return
        drag.current.isActive = false
        if (frame !== 0) {
          cancelAnimationFrame(frame)
          move()
        }
        target.current?.end()
        onScrubbingChange(false)
      })
  }, [target, isEnabled, onScrubbingChange])
}

function ControlLabel({
  text,
  isStacked,
  isDisabled,
  isInvalid,
  isModified,
  isRead,
  width,
  scrub,
  canScrub,
  onPress,
  onReset,
  children,
}: {
  text: string | undefined
  isRead: boolean
  isStacked: boolean
  isDisabled: boolean
  isInvalid: boolean
  isModified: boolean
  width: DimensionValue
  scrub: React.RefObject<ControlScrub | null>
  canScrub: boolean
  onPress: (() => void) | undefined
  onReset: (() => void) | undefined
  children: React.ReactNode
}) {
  const [isScrubbing, setIsScrubbing] = React.useState(false)
  const gesture = useScrubGesture(scrub, canScrub, setIsScrubbing)
  const icon = useMarkIcon()
  const label = (
    <Pressable
      data-slot="control-label"
      data-stacked={isStacked}
      accessible={false}
      disabled={isDisabled}
      className="cn-control-label flex-row items-center disabled:opacity-50"
      style={isStacked ? undefined : { width }}
      onPress={onPress}
    >
      <TextStyle className="cn-control-label-text">
        <Text
          data-modified={isModified}
          data-invalid={isInvalid}
          data-scrubbing={isScrubbing}
          aria-hidden={isRead}
          numberOfLines={1}
          className="cn-control-label-state shrink"
        >
          {children}
        </Text>
      </TextStyle>
      {onReset ? (
        <Pressable
          data-slot="control-reset"
          role="button"
          accessibilityLabel={text ? `Reset ${text}` : "Reset"}
          hitSlop={RESET_SLOP}
          className="cn-control-reset shrink-0 items-center justify-center"
          onPress={onReset}
        >
          <TextStyle className="cn-control-reset-text">
            <RotateCcwIcon size={icon.size} strokeWidth={icon.strokeWidth} />
          </TextStyle>
        </Pressable>
      ) : null}
    </Pressable>
  )
  if (!canScrub) return label
  return <GestureDetector gesture={gesture}>{label}</GestureDetector>
}

const RESET_SLOP = 14

function Control({
  label,
  description,
  error,
  action,
  actions,
  layout = "inline",
  name,
  names,
  keywords,
  when,
  disabled,
  readOnly,
  modified,
  onReset,
  isLabelRead = false,
  className,
  style,
  children,
  ...props
}: ControlProps) {
  const labelText = typeof label === "string" ? label : undefined
  const { context, isFound, isWanted, isModified, isLoading, reset, scrub } =
    useControlRow({
      name,
      names,
      label: labelText,
      keywords,
      when,
      disabled,
      readOnly,
      modified,
      onReset,
      hasDescription: Boolean(description),
      hasError: Boolean(error),
    })
  const { labelWidth, hasGutter, isNarrow, isFlush } = React.use(
    ControlsLayoutContext
  )
  const field = useRowField(context.isInvalid, context.isDisabled)
  const feedback = useFeedback()
  // The number inside claims the label as it mounts. Only then does the label
  // pay for a gesture, so a row of anything else never does.
  const [canScrub, setCanScrub] = React.useState(false)
  React.useLayoutEffect(() => {
    setCanScrub(scrub.current !== null)
  })
  if (!isWanted) return null
  const isStacked = layout === "stacked" || isNarrow
  const canReset = isModified && reset && !context.isDisabled
  return (
    <ControlRowContext value={context}>
      <FieldContext value={field}>
        <View
          data-slot="control"
          data-layout={layout}
          data-flush={isFlush}
          style={[isFound ? undefined : HIDDEN, style]}
          className={cn("cn-control flex-row items-start", className)}
          {...props}
        >
          {hasGutter ? (
            <View
              data-slot="control-action"
              className="cn-control-action shrink-0 items-start justify-center"
            >
              {action}
            </View>
          ) : null}
          <View
            data-stacked={isStacked}
            className="min-w-0 flex-1 flex-row items-start data-[stacked=true]:flex-col data-[stacked=true]:items-stretch"
          >
            {label || canReset ? (
              <ControlLabel
                text={labelText}
                isStacked={isStacked}
                isDisabled={context.isDisabled}
                isInvalid={context.isInvalid}
                isModified={isModified}
                isRead={isLabelRead}
                width={labelWidth}
                scrub={scrub}
                canScrub={canScrub && !isLoading}
                onPress={isLoading ? undefined : field.activate}
                onReset={
                  canReset
                    ? () => {
                        feedback("tick")
                        reset()
                      }
                    : undefined
                }
              >
                {label}
              </ControlLabel>
            ) : isStacked ? null : (
              <View style={{ width: labelWidth }} />
            )}
            <View
              data-stacked={isStacked}
              className="min-w-0 data-[stacked=false]:flex-1"
            >
              <View
                data-slot="control-content"
                className="cn-control-content flex-row items-center"
              >
                {isLoading ? (
                  // The control itself holds the row's size, however tall it
                  // is, so the ones under it stay where they are.
                  <View
                    pointerEvents="none"
                    aria-hidden
                    importantForAccessibility="no-hide-descendants"
                    className="cn-control-loading min-w-0 flex-1 flex-row items-center"
                  >
                    <View className="cn-control-loading-field min-w-0 flex-1 flex-row items-center opacity-0">
                      {renderTextChildren(children)}
                    </View>
                    <Skeleton className="cn-control-skeleton absolute inset-0" />
                  </View>
                ) : (
                  renderTextChildren(children)
                )}
                {actions ? (
                  <View
                    data-slot="control-actions"
                    className="cn-control-actions shrink-0 flex-row items-center"
                  >
                    {actions}
                  </View>
                ) : null}
              </View>
              {description ? (
                <Text
                  data-slot="control-description"
                  className="cn-control-description"
                >
                  {description}
                </Text>
              ) : null}
              {error ? (
                <Text
                  data-slot="control-error"
                  role="alert"
                  accessibilityLiveRegion="polite"
                  className="cn-control-error"
                >
                  {error}
                </Text>
              ) : null}
            </View>
          </View>
        </View>
      </FieldContext>
    </ControlRowContext>
  )
}

const ROW_OPTIONS: ReadonlySet<string> = new Set<keyof ControlRowOptions>([
  "label",
  "description",
  "error",
  "action",
  "actions",
  "layout",
  "names",
  "keywords",
  "when",
  "modified",
  "onReset",
])

type RowlessProps<P> = Omit<P, keyof ControlRowOptions>

type InRowProps = {
  field: React.ComponentType<Record<string, unknown>>
  props: ControlRowOptions &
    Pick<ControlRowProps, "name" | "disabled" | "readOnly">
}

/**
 * A value control, and its row when there is something for the row to show.
 * It compares what it was given: a parent that holds the values renders on
 * every frame of a drag, and only the row being dragged has to follow it.
 */
const InRow = React.memo(
  function InRow({ field: Field, props }: InRowProps) {
    const row: Record<string, unknown> = {}
    const own: Record<string, unknown> = {}
    for (const [key, value] of Object.entries(props))
      if (ROW_OPTIONS.has(key)) row[key] = value
      else own[key] = value
    const field = <Field {...own} />
    if (Object.values(row).every((value) => value === undefined)) return field
    const { name, disabled, readOnly } = props
    return (
      <Control
        isLabelRead
        name={name}
        disabled={disabled}
        readOnly={readOnly}
        {...row}
      >
        {field}
      </Control>
    )
  },
  (previous, next) =>
    previous.field === next.field && isSameProps(previous.props, next.props)
)

/** Draws a value control from the props of its row and its own together. */
function renderInRow<P extends InRowProps["props"]>(
  field: React.ComponentType<RowlessProps<P>>,
  props: P
) {
  return <InRow field={field as InRowProps["field"]} props={props} />
}

/** Names what a control opens after its row. */
function withTitle<P extends { label?: React.ReactNode; title?: string }>(
  props: P
): P {
  return typeof props.label === "string"
    ? { ...props, title: props.title ?? props.label }
    : props
}

// MARK: Field

type FocusHandlers = Pick<
  React.ComponentProps<typeof TextInput>,
  "onFocus" | "onBlur"
>

/** What the input inside a field tells its frame. */
const ControlFocusContext = React.createContext<FocusHandlers>({})

// Placeholders compile only as literals, so the frame's two ends are cva calls.
const controlFieldRest = cva("", {
  variants: {
    variant: {
      filled: "cn-control-field-rest-filled",
      outline: "cn-control-field-rest-outline",
    },
  },
})
const controlFieldFocus = cva("cn-control-field-focus")

type ControlFieldProps = Omit<
  React.ComponentProps<typeof Animated.View>,
  "children"
> & {
  variant?: ControlsVariant
  isDisabled?: boolean
  isInvalid?: boolean
  children?: React.ReactNode
}

/** The frame every control sits in, for one of your own. */
function ControlField({
  variant = "filled",
  isDisabled = false,
  isInvalid = false,
  className,
  style,
  children,
  ...props
}: ControlFieldProps) {
  const frame = useFieldFrame({
    restClassName: controlFieldRest({ variant }),
    focusClassName: controlFieldFocus(),
    isInvalid,
  })
  // They only set the frame's own state, so the first ones stay good.
  const [handlers] = React.useState<FocusHandlers>(() => ({
    onFocus: frame.onFocus,
    onBlur: frame.onBlur,
  }))
  return (
    <ControlFocusContext value={handlers}>
      <Animated.View
        data-slot="control-field"
        data-variant={variant}
        data-disabled={isDisabled}
        data-invalid={isInvalid}
        className={cn(
          "cn-control-field relative min-w-0 flex-1 flex-row items-center",
          className
        )}
        style={[frame.frameStyle, style]}
        {...props}
      >
        <TextStyle className="cn-control-field-text">
          {renderTextChildren(children)}
        </TextStyle>
      </Animated.View>
    </ControlFocusContext>
  )
}

// MARK: Popup

type ControlPopupContextValue = {
  isOpen: boolean
  setIsOpen: (open: boolean) => void
  /** A sheet on a phone, a popover where there is room beside the panel. */
  isSheet: boolean
}

const ControlPopupContext =
  React.createContext<ControlPopupContextValue | null>(null)

function useControlPopup() {
  const popup = React.use(ControlPopupContext)
  if (!popup) throw new Error("This part goes inside a ControlPopupRoot.")
  return popup
}

/** Whether a control's own surface is open, and which surface it is. */
function ControlPopupRoot({
  open,
  defaultOpen = false,
  onOpenChange,
  children,
}: {
  open?: boolean
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
  children: React.ReactNode
}) {
  const [isOpenByDefault, setIsOpenByDefault] = React.useState(defaultOpen)
  const isOpen = open ?? isOpenByDefault
  const isSheet = useWindowDimensions().width < TABLET_MIN_WIDTH
  const setIsOpen = React.useCallback(
    (next: boolean) => {
      setIsOpenByDefault(next)
      onOpenChange?.(next)
    },
    [onOpenChange]
  )
  const context = React.useMemo(
    () => ({ isOpen, setIsOpen, isSheet }),
    [isOpen, setIsOpen, isSheet]
  )
  const popup = (
    <ControlPopupContext value={context}>{children}</ControlPopupContext>
  )
  return isSheet ? (
    popup
  ) : (
    // Popover's root is a view of its own, so it fills the row as its field does.
    <Popover
      open={isOpen}
      onOpenChange={setIsOpen}
      className="min-w-0 flex-1 flex-row"
    >
      {popup}
    </Popover>
  )
}

function ControlPopupTrigger({
  children,
  ...props
}: Omit<
  React.ComponentProps<typeof PopoverTrigger>,
  "children" | "onPress" | "asChild"
> & {
  children?: React.ReactNode
}) {
  const { isOpen, setIsOpen, isSheet } = useControlPopup()
  if (!isSheet) return <PopoverTrigger {...props}>{children}</PopoverTrigger>
  return (
    <Pressable
      role="button"
      aria-expanded={isOpen}
      onPress={() => setIsOpen(true)}
      {...props}
    >
      {children}
    </Pressable>
  )
}

/** The panel a control opens: its title over rows on the panel's own grid. */
function ControlPopupContent({
  title,
  align = "end",
  children,
  className,
}: {
  title: string
  /** The trigger's edge a popover lines up with. */
  align?: "start" | "end"
  children: React.ReactNode
  className?: string
}) {
  const { isOpen, setIsOpen, isSheet } = useControlPopup()
  const { height } = useWindowDimensions()
  // A surface leaves the React tree, so what the rows read goes with it.
  const panel = useControlsContext()
  const scope = React.use(ControlScopeContext)
  const content = (
    <ControlsContext value={panel}>
      <ControlScopeContext value={scope}>
        <ControlsLayoutContext value={POPUP_LAYOUT}>
          <View
            data-slot="control-popup-content"
            data-sheet={isSheet}
            className="cn-control-popup-content"
          >
            {children}
          </View>
        </ControlsLayoutContext>
      </ControlScopeContext>
    </ControlsContext>
  )
  if (!isSheet)
    return (
      <PopoverContent
        align={align}
        className={cn("cn-control-popup", className)}
      >
        <PopoverTitle className="cn-control-popup-title">{title}</PopoverTitle>
        <SheetSurfaceScrollView style={{ maxHeight: height * 0.6 }}>
          {content}
        </SheetSurfaceScrollView>
      </PopoverContent>
    )
  return (
    // No scrim: what the values change stays in view over the sheet.
    <Drawer
      open={isOpen}
      onOpenChange={setIsOpen}
      overlay="none"
      showSwipeHandle
    >
      <DrawerContent className={cn("cn-control-popup-sheet", className)}>
        <DrawerTitle className="cn-control-popup-title cn-control-popup-sheet-title">
          {title}
        </DrawerTitle>
        <SheetSurfaceScrollView className="shrink">
          {content}
        </SheetSurfaceScrollView>
      </DrawerContent>
    </Drawer>
  )
}

type ControlPopupProps = {
  /** What the closed control shows. */
  trigger: React.ReactNode
  /** The popup's heading, and its name for screen readers. */
  title: string
  open?: boolean
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
  /** Kept so code moves across: a finger gives no notice before a press. */
  onIntent?: () => void
  /** The closed control's value, read after its name. */
  valueText?: string
  children: React.ReactNode
  className?: string
}

/**
 * A control that opens the rows behind it: in a sheet on a phone, in a popover
 * where there is room. Its content isn't rendered until it opens.
 */
function ControlPopup({
  trigger,
  title,
  open,
  defaultOpen,
  onOpenChange,
  onIntent: _onIntent,
  valueText,
  children,
  className,
  isDisabled = false,
  isInvalid = false,
  variant = "filled",
  hasClear = false,
  ...props
}: ControlPopupProps &
  Pick<
    React.ComponentProps<typeof Pressable>,
    "accessibilityActions" | "onAccessibilityAction"
  > &
  Pick<ControlFieldProps, "variant" | "isDisabled" | "isInvalid"> & {
    /** Leaves room for the × at its end. */
    hasClear?: boolean
  }) {
  const press = usePressScale()
  return (
    <ControlPopupRoot
      open={open}
      defaultOpen={defaultOpen}
      onOpenChange={onOpenChange}
    >
      <ControlPopupTrigger
        data-slot="control-trigger"
        data-variant={variant}
        data-invalid={isInvalid}
        data-clear={hasClear}
        disabled={isDisabled}
        accessibilityLabel={title}
        accessibilityValue={valueText ? { text: valueText } : undefined}
        className={cn(
          "cn-control-trigger relative min-w-0 flex-1 flex-row items-center overflow-hidden disabled:opacity-50",
          className
        )}
        onPressIn={press.onPressIn}
        onPressOut={press.onPressOut}
        {...props}
      >
        <PressWash press={press} className="cn-control-wash" />
        <TextStyle className="cn-control-field-text">{trigger}</TextStyle>
      </ControlPopupTrigger>
      <ControlPopupContent title={title}>{children}</ControlPopupContent>
    </ControlPopupRoot>
  )
}

// MARK: Group

type ControlGroupProps = Omit<React.ComponentProps<typeof View>, "children"> & {
  title?: React.ReactNode
  /** Folds the rows away from its title. */
  collapsible?: boolean
  open?: boolean
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
  /** Buttons at the end of the title. */
  actions?: React.ReactNode
  /** What a group without rows says. */
  empty?: React.ReactNode
  disabled?: boolean
  children?: React.ReactNode
}

function ControlGroup({
  title,
  collapsible = false,
  open: openProp,
  defaultOpen = true,
  onOpenChange,
  actions,
  empty,
  disabled = false,
  className,
  style,
  children,
  ...props
}: ControlGroupProps) {
  const id = React.useId()
  const [isOpenByDefault, setIsOpen] = React.useState(defaultOpen)
  const isOpen = openProp ?? isOpenByDefault
  const parents = React.use(ControlGroupsContext)
  const titleText = typeof title === "string" ? title : undefined
  const groups = React.useMemo(
    () => [...parents, { id, title: titleText }],
    [parents, id, titleText]
  )
  const panel = useControlsContext()
  const { isFlush } = React.use(ControlsLayoutContext)
  const isDisabled = disabled || (panel?.isDisabled ?? false)
  const inner = React.useMemo(
    () => (panel ? { ...panel, isDisabled } : null),
    [panel, isDisabled]
  )
  // A search opens the groups it finds something in, and folds them back.
  const isSearching = useControlsSearch(({ result }) => result !== null)
  const isFound = useControlsSearch(({ result }) =>
    result ? result.groups.has(id) : true
  )
  const isShown = !collapsible || isOpen || isSearching
  const feedback = useFeedback()
  const toggle = () => {
    feedback(isShown ? "collapse" : "expand")
    setIsOpen(!isShown)
    onOpenChange?.(!isShown)
  }

  const rows =
    children === undefined ? (
      <Text className="cn-control-group-empty">{empty}</Text>
    ) : (
      children
    )

  return (
    <ControlGroupsContext value={groups}>
      <ControlsContext value={inner}>
        <View
          data-slot="control-group"
          role={title ? "group" : undefined}
          style={[isFound ? undefined : HIDDEN, style]}
          className={cn("cn-control-group", className)}
          {...props}
        >
          {title || actions ? (
            <View
              data-slot="control-group-header"
              data-flush={isFlush}
              className="cn-control-group-header flex-row items-center"
            >
              {collapsible ? (
                <Pressable
                  data-slot="control-group-trigger"
                  role="button"
                  aria-expanded={isShown}
                  accessibilityLabel={titleText}
                  className="cn-control-group-trigger min-w-0 flex-1 flex-row items-center"
                  onPress={toggle}
                >
                  <Text
                    numberOfLines={1}
                    className="cn-control-group-heading min-w-0 flex-1"
                  >
                    {title}
                  </Text>
                  <GroupChevron isOpen={isShown} />
                </Pressable>
              ) : (
                <Text
                  role="heading"
                  numberOfLines={1}
                  className="cn-control-group-heading min-w-0 flex-1"
                >
                  {title}
                </Text>
              )}
              {actions ? (
                <View
                  data-slot="control-group-actions"
                  className="cn-control-group-actions shrink-0 flex-row items-center"
                >
                  {actions}
                </View>
              ) : null}
            </View>
          ) : null}
          {collapsible ? (
            <DisclosurePanel
              data-slot="control-group-content"
              isOpen={isShown}
              className="cn-control-group-content"
            >
              {rows}
            </DisclosurePanel>
          ) : (
            <View
              data-slot="control-group-content"
              className="cn-control-group-content"
            >
              {rows}
            </View>
          )}
        </View>
      </ControlsContext>
    </ControlGroupsContext>
  )
}

/** Points along the line when folded and down when open. */
function GroupChevron({ isOpen }: { isOpen: boolean }) {
  const motion = useMotion("disclosure")
  const icon = useMarkIcon()
  const turn = useSharedValue(isOpen ? 1 : 0)
  React.useEffect(() => {
    turn.set(
      withTiming(isOpen ? 1 : 0, {
        duration: motion.isReduced ? 0 : motion.enterMs,
        easing: motion.moveEasing,
      })
    )
  }, [isOpen, motion, turn])
  const style = useAnimatedStyle(() => ({
    transform: [{ rotate: `${turn.get() * 90}deg` }],
  }))
  return (
    <Animated.View className="cn-control-group-chevron shrink-0" style={style}>
      <TextStyle className="cn-control-group-chevron-text">
        <IconProvider size={icon.size} strokeWidth={icon.strokeWidth}>
          <ChevronRightIcon aria-hidden />
        </IconProvider>
      </TextStyle>
    </Animated.View>
  )
}

/** A hairline between rows of one group. */
function ControlSeparator({
  className,
  ...props
}: React.ComponentProps<typeof View>) {
  const { isFlush } = React.use(ControlsLayoutContext)
  return (
    <View
      data-slot="control-separator"
      data-flush={isFlush}
      role="separator"
      className={cn("cn-control-separator", className)}
      {...props}
    />
  )
}

export {
  Control,
  ControlField,
  ControlFocusContext,
  ControlGroup,
  ControlPopup,
  ControlPopupContent,
  ControlPopupRoot,
  ControlPopupTrigger,
  ControlSeparator,
  ControlsLayoutContext,
  renderInRow,
  useScrubGesture,
  withTitle,
  type ControlGroupProps,
  type ControlProps,
  type ControlRowOptions,
  type ControlsLayout,
}
