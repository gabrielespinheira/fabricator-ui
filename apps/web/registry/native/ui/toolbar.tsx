import * as React from "react"
import { IconProvider } from "@fabricator-ui/icons-react-native"
import { useControllableState } from "@rn-primitives/hooks"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"
import { LinearGradient } from "expo-linear-gradient"
import {
  type GestureResponderEvent,
  Linking,
  Pressable,
  TextInput,
  View,
} from "react-native"
import Animated, {
  type SharedValue,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
} from "react-native-reanimated"
import { useCSSVariable, useResolveClassNames } from "uniwind"

import {
  getToolbarAxis,
  getToolbarEdgeDistances,
  getToolbarSeparatorOrientation,
  getToolbarToggleValue,
  isToolbarScrollable,
  type ToolbarOrientation,
} from "@/registry/fabricator/shared/lib/toolbar-model"
import { getTouchSlop } from "@/registry/native/lib/density-scale"
import { useFeedback } from "@/registry/native/lib/feedback"
import {
  FluidHoverArea,
  FluidHoverHighlight,
  FluidHoverProvider,
  FluidHoverSelection,
  useFluidHover,
  useFluidRow,
} from "@/registry/native/lib/fluid-hover"
import {
  getEmphasisStroke,
  useIconStroke,
} from "@/registry/native/lib/icon-stroke"
import { usePressScale } from "@/registry/native/lib/motion"
import { parseNumber } from "@/registry/native/lib/motion-tokens"
import { PressWash, StateFill } from "@/registry/native/lib/press-wash"
import {
  getEdgeFade,
  getFadeOpacity,
  pickFadeColor,
} from "@/registry/native/lib/scroll-fade-model"
import { useSurfaceColor } from "@/registry/native/lib/surface-color"
import { DensityScope, useControlSize } from "@/registry/native/ui/density"
import { renderTextChildren, TextStyle } from "@/registry/native/ui/text"

// A row or column of commands, icon-only or with labels, in groups split by
// hairlines, as on the website. A press washes the item; a toggle group
// lights one highlight and, in single mode, slides its selection. Arrow-key
// roving has no touch equivalent: VoiceOver and TalkBack read the toolbar
// and each item's name. A row wider than its container scrolls sideways,
// its items dissolving into the bar's fill at the edges.

const AnimatedPressable = Animated.createAnimatedComponent(Pressable)

const toolbarVariants = cva(
  "cn-toolbar flex-row items-center self-start data-[orientation=vertical]:flex-col data-[orientation=vertical]:items-stretch",
  {
    variants: {
      variant: {
        default: "cn-toolbar-variant-default",
        ghost: "cn-toolbar-variant-ghost",
        inverted: "cn-toolbar-variant-inverted",
      },
      size: {
        sm: "cn-toolbar-size-sm",
        default: "cn-toolbar-size-default",
        lg: "cn-toolbar-size-lg",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

const toolbarButtonVariants = cva(
  "cn-toolbar-button shrink-0 flex-row items-center justify-center disabled:opacity-50",
  {
    variants: {
      size: {
        default: "cn-toolbar-button-size-default",
        icon: "cn-toolbar-button-size-icon",
      },
    },
    defaultVariants: {
      size: "default",
    },
  }
)

// Muted at rest, foreground while held, on or lit; the inverted toolbar's
// fill turns both steps to the background colour.
// Each tone is its own placeholder: one shared by several cva calls compiles once.
const TOOLBAR_BUTTON_TONES = {
  rest: cva("cn-toolbar-button-text-rest"),
  lit: cva("cn-toolbar-button-text-lit"),
  "inverted-rest": cva("cn-toolbar-button-text-inverted-rest"),
  "inverted-lit": cva("cn-toolbar-button-text-inverted-lit"),
}

// The colour the edge fades paint: the bar's own fill. The ghost bar has
// none, so it takes the surface it sits on, then the page.
const toolbarFadeColorVariants = cva("", {
  variants: {
    variant: {
      default: "cn-toolbar-fade-color-variant-default",
      ghost: "cn-toolbar-fade-color-variant-ghost",
      inverted: "cn-toolbar-fade-color-variant-inverted",
    },
  },
  defaultVariants: {
    variant: "default",
  },
})

// The row's items inside its scroller.
const toolbarContentVariants = cva(
  "cn-toolbar-content grow flex-row items-center"
)

// The pressed and on fills, under the content.
const toolbarButtonWashVariants = cva("cn-toolbar-button-wash", {
  variants: {
    variant: {
      default: "cn-toolbar-button-wash-variant-default",
      ghost: "cn-toolbar-button-wash-variant-ghost",
      inverted: "cn-toolbar-button-wash-variant-inverted",
    },
  },
  defaultVariants: {
    variant: "default",
  },
})

type ToolbarVariant = NonNullable<
  VariantProps<typeof toolbarVariants>["variant"]
>
type ToolbarItemSize = NonNullable<
  VariantProps<typeof toolbarButtonVariants>["size"]
>

/** The row runs past its bar, so a swipe across it scrolls. */
const ToolbarScrollContext = React.createContext(false)

const ToolbarContext = React.createContext<{
  orientation: ToolbarOrientation
  variant: ToolbarVariant
}>({ orientation: "horizontal", variant: "default" })

type ToolbarToggleGroupState = {
  value: string[]
  toggle: (item: string, pressed: boolean) => void
  isSingle: boolean
  isDisabled: boolean
}

const ToolbarToggleGroupContext =
  React.createContext<ToolbarToggleGroupState | null>(null)

function getTone(
  variant: ToolbarVariant,
  isForeground: boolean
): keyof typeof TOOLBAR_BUTTON_TONES {
  if (variant === "inverted")
    return isForeground ? "inverted-lit" : "inverted-rest"
  return isForeground ? "lit" : "rest"
}

function Toolbar({
  className,
  variant = "default",
  size = "default",
  orientation = "horizontal",
  children,
  ...props
}: React.ComponentProps<typeof View> &
  VariantProps<typeof toolbarVariants> & {
    orientation?: ToolbarOrientation
    children?: React.ReactNode
  }) {
  const resolvedVariant = variant ?? "default"
  const control = useControlSize(size === "default" ? undefined : size)
  const context = React.useMemo(
    () => ({ orientation, variant: resolvedVariant }),
    [orientation, resolvedVariant]
  )
  return (
    <DensityScope density={control.density}>
      <ToolbarContext value={context}>
        <View
          data-slot="toolbar"
          data-variant={resolvedVariant}
          data-size={size ?? "default"}
          data-orientation={orientation}
          role="toolbar"
          className={cn(toolbarVariants({ variant, size }), className)}
          {...props}
        >
          {orientation === "horizontal" ? (
            <ToolbarScroller variant={resolvedVariant}>
              {children}
            </ToolbarScroller>
          ) : (
            children
          )}
        </View>
      </ToolbarContext>
    </DensityScope>
  )
}

/**
 * A row's items, scrolling sideways once they run past the bar. While they
 * fit it stays still, so a drag across a toggle group lights its items. Once
 * they scroll, that takes a hold.
 */
function ToolbarScroller({
  variant,
  children,
}: {
  variant: ToolbarVariant
  children?: React.ReactNode
}) {
  const { color: themeColor } = useResolveClassNames(
    toolbarFadeColorVariants({ variant })
  )
  const surface = useSurfaceColor()
  const color = pickFadeColor({
    surface: variant === "ghost" ? surface : undefined,
    theme: themeColor,
  })
  const fadeSize = parseNumber(useCSSVariable("--density-24"), 24)
  // A field takes the room the bar was given; buttons alone keep to theirs.
  const hasField = React.Children.toArray(children).some(
    (child) => React.isValidElement(child) && child.type === ToolbarInput
  )
  const [isScrollable, setIsScrollable] = React.useState(false)
  const offset = useSharedValue(0)
  const viewport = useSharedValue(0)
  const content = useSharedValue(0)
  const fromStart = useSharedValue(0)
  const toEnd = useSharedValue(0)
  // What's measured, for this thread: a shared value just set still reads as
  // its old one here.
  const measured = React.useRef({ viewport: 0, content: 0 })

  const update = () => {
    "worklet"
    const edges = getToolbarEdgeDistances({
      offset: offset.get(),
      content: content.get(),
      viewport: viewport.get(),
    })
    fromStart.set(edges.fromStart)
    toEnd.set(edges.toEnd)
  }
  const measure = (next: Partial<typeof measured.current>) => {
    measured.current = { ...measured.current, ...next }
    viewport.set(measured.current.viewport)
    content.set(measured.current.content)
    const edges = getToolbarEdgeDistances({
      offset: offset.get(),
      ...measured.current,
    })
    fromStart.set(edges.fromStart)
    toEnd.set(edges.toEnd)
    setIsScrollable(isToolbarScrollable(measured.current))
  }
  const onScroll = useAnimatedScrollHandler((event) => {
    offset.set(event.contentOffset.x)
    update()
  })

  return (
    <View
      data-slot="toolbar-viewport"
      data-filled={hasField}
      className="cn-toolbar-viewport relative"
    >
      <Animated.ScrollView
        horizontal
        scrollEnabled={isScrollable}
        showsHorizontalScrollIndicator={false}
        scrollEventThrottle={16}
        onScroll={onScroll}
        onLayout={(event) =>
          measure({ viewport: event.nativeEvent.layout.width })
        }
        onContentSizeChange={(width) => measure({ content: width })}
        contentContainerClassName={toolbarContentVariants()}
      >
        <ToolbarScrollContext value={isScrollable}>
          {children}
        </ToolbarScrollContext>
      </Animated.ScrollView>
      <ToolbarEdgeFade
        edge="start"
        color={color}
        distance={fromStart}
        size={fadeSize}
      />
      <ToolbarEdgeFade
        edge="end"
        color={color}
        distance={toEnd}
        size={fadeSize}
      />
    </View>
  )
}

/** Shows once a fade's worth of items is past its edge. */
function ToolbarEdgeFade({
  edge,
  color,
  distance,
  size,
}: {
  edge: "start" | "end"
  color: string
  distance: SharedValue<number>
  size: number
}) {
  const style = useAnimatedStyle(() => ({
    opacity: getFadeOpacity(distance.value, size),
  }))
  return (
    <Animated.View
      pointerEvents="none"
      data-edge={edge}
      className="cn-toolbar-fade absolute"
      style={style}
    >
      <LinearGradient
        {...getEdgeFade({ color, edge })}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
        style={{ flex: 1 }}
      />
    </Animated.View>
  )
}

function ToolbarGroup({
  className,
  ...props
}: React.ComponentProps<typeof View>) {
  const { orientation } = React.use(ToolbarContext)
  return (
    <View
      data-slot="toolbar-group"
      data-orientation={orientation}
      role="group"
      className={cn(
        "cn-toolbar-group shrink-0 flex-row items-center data-[orientation=vertical]:flex-col data-[orientation=vertical]:items-stretch",
        className
      )}
      {...props}
    />
  )
}

function ToolbarSeparator({
  className,
  ...props
}: React.ComponentProps<typeof View>) {
  const { orientation, variant } = React.use(ToolbarContext)
  const separatorOrientation = getToolbarSeparatorOrientation(orientation)
  return (
    <View
      data-slot="toolbar-separator"
      data-orientation={separatorOrientation}
      data-variant={variant}
      role="separator"
      className={cn("cn-toolbar-separator shrink-0", className)}
      {...props}
    />
  )
}

/**
 * A trailing icon (`data-icon="inline-end"`, a menu's chevron) draws a step
 * smaller than the icon that names the command, as Button's does.
 */
function withTrailingIconStep(
  children: React.ReactNode,
  size: number,
  strokeWidth: number | undefined
) {
  return React.Children.map(children, (child) =>
    React.isValidElement<{ "data-icon"?: unknown }>(child) &&
    child.props["data-icon"] === "inline-end" ? (
      <IconProvider size={size} strokeWidth={strokeWidth}>
        {child}
      </IconProvider>
    ) : (
      child
    )
  )
}

/** The pressable every toolbar item draws: a wash, an on fill, its tone. */
function ToolbarItem({
  className,
  size = "default",
  isOn = false,
  isLit = false,
  paintsOwnFill = true,
  paintsPress = true,
  children,
  onPressIn,
  onPressOut,
  style,
  hitSlop,
  ...props
}: Omit<React.ComponentProps<typeof Pressable>, "children"> & {
  className?: string
  size?: ToolbarItemSize | null
  isOn?: boolean
  isLit?: boolean
  paintsOwnFill?: boolean
  /** Off in a toggle group, whose highlight already paints the press. */
  paintsPress?: boolean
  children?: React.ReactNode
}) {
  const { orientation, variant } = React.use(ToolbarContext)
  const press = usePressScale()
  const [isHeld, setIsHeld] = React.useState(false)
  const control = useControlSize()
  const slop = getTouchSlop(control.height)
  const pressStyle = useAnimatedStyle(() => ({
    transform: [{ scale: isOn ? 1 : press.scale.value }],
  }))
  const isForeground = isOn || isHeld || isLit
  const trailingIconStroke = isForeground
    ? getEmphasisStroke(control.smallIcon)
    : undefined
  return (
    <TextStyle
      eases
      className={TOOLBAR_BUTTON_TONES[getTone(variant, isForeground)]()}
    >
      <IconProvider strokeWidth={useIconStroke(isForeground)}>
        <AnimatedPressable
          data-size={size ?? "default"}
          data-orientation={orientation}
          accessibilityState={{ disabled: Boolean(props.disabled) }}
          // Across the toolbar only: along it a slop would take a neighbour's press.
          hitSlop={
            hitSlop ??
            (orientation === "vertical"
              ? { left: slop, right: slop }
              : { top: slop, bottom: slop })
          }
          className={cn(toolbarButtonVariants({ size }), className)}
          style={[pressStyle, style]}
          onPressIn={(event) => {
            press.onPressIn()
            setIsHeld(true)
            onPressIn?.(event)
          }}
          onPressOut={(event) => {
            press.onPressOut()
            setIsHeld(false)
            onPressOut?.(event)
          }}
          {...props}
        >
          {paintsOwnFill ? (
            <StateFill
              isOn={isOn}
              className={toolbarButtonWashVariants({ variant })}
            />
          ) : null}
          {paintsPress ? (
            <PressWash
              press={press}
              className={toolbarButtonWashVariants({ variant })}
            />
          ) : null}
          {renderTextChildren(
            withTrailingIconStep(
              children,
              control.smallIcon,
              trailingIconStroke
            )
          )}
        </AnimatedPressable>
      </IconProvider>
    </TextStyle>
  )
}

function ToolbarButton({
  size = "default",
  onPress,
  "aria-pressed": isPressed,
  ...props
}: React.ComponentProps<typeof Pressable> &
  VariantProps<typeof toolbarButtonVariants> & {
    className?: string
    children?: React.ReactNode
    /** Whether what it switches is on; unset for a button that runs something. */
    "aria-pressed"?: boolean
  }) {
  const feedback = useFeedback()
  return (
    <ToolbarItem
      data-slot="toolbar-button"
      accessibilityRole={isPressed === undefined ? "button" : "togglebutton"}
      aria-checked={isPressed}
      isOn={isPressed === true}
      size={size}
      onPress={(event: GestureResponderEvent) => {
        feedback("tap")
        onPress?.(event)
      }}
      {...props}
    />
  )
}

function ToolbarLink({
  className,
  size = "default",
  href,
  onPress,
  ...props
}: React.ComponentProps<typeof Pressable> &
  VariantProps<typeof toolbarButtonVariants> & {
    className?: string
    children?: React.ReactNode
    /** Opened with the system's handler when the link is pressed. */
    href?: string
  }) {
  const feedback = useFeedback()
  return (
    <ToolbarItem
      data-slot="toolbar-link"
      role="link"
      size={size}
      className={cn("cn-toolbar-link", className)}
      onPress={(event: GestureResponderEvent) => {
        feedback("tick")
        onPress?.(event)
        if (href && !event.defaultPrevented) void Linking.openURL(href)
      }}
      {...props}
    />
  )
}

function ToolbarInput({
  className,
  disabled,
  editable,
  ...props
}: React.ComponentProps<typeof TextInput> & { disabled?: boolean }) {
  const { variant } = React.use(ToolbarContext)
  const isEditable = editable ?? !disabled
  return (
    <TextInput
      data-slot="toolbar-input"
      data-variant={variant}
      aria-disabled={!isEditable}
      editable={isEditable}
      placeholderTextColorClassName={
        variant === "inverted"
          ? "accent-background/60"
          : "accent-muted-foreground"
      }
      selectionColorClassName="accent-primary"
      className={cn(
        "cn-toolbar-input min-w-0 flex-1 disabled:opacity-50",
        className
      )}
      {...props}
    />
  )
}

function ToolbarToggleGroup({
  className,
  value,
  defaultValue = [],
  onValueChange,
  multiple = false,
  disabled = false,
  children,
  ...props
}: Omit<React.ComponentProps<typeof View>, "children"> & {
  /** The values of the pressed items. */
  value?: string[]
  /** The values of the items pressed at first, when uncontrolled. */
  defaultValue?: string[]
  /** Called with the values of the pressed items when they change. */
  onValueChange?: (value: string[]) => void
  /** Whether more than one item can be pressed at once. */
  multiple?: boolean
  disabled?: boolean
  children?: React.ReactNode
}) {
  const { orientation, variant } = React.use(ToolbarContext)
  const [current = [], setCurrent] = useControllableState({
    prop: value,
    defaultProp: defaultValue,
    onChange: onValueChange,
  })
  const isSingle = !multiple
  const isScrollable = React.use(ToolbarScrollContext)
  const fluid = useFluidHover({
    selected: isSingle ? current[0] : undefined,
    axis: getToolbarAxis(orientation),
    track: isScrollable ? "hold" : "drag",
  })

  const toggleContext = React.useMemo<ToolbarToggleGroupState>(
    () => ({
      value: current,
      isSingle,
      isDisabled: disabled,
      toggle: (item, pressed) =>
        setCurrent(
          getToolbarToggleValue({
            value: current,
            item,
            pressed,
            multiple,
          })
        ),
    }),
    [current, isSingle, disabled, setCurrent, multiple]
  )
  return (
    <FluidHoverProvider fluid={fluid}>
      <FluidHoverArea fluid={fluid}>
        <View
          ref={fluid.attach}
          data-slot="toolbar-toggle-group"
          data-orientation={orientation}
          data-multiple={multiple}
          role="group"
          aria-disabled={disabled}
          className={cn(
            "cn-toolbar-toggle-group shrink-0 flex-row items-center data-[orientation=vertical]:flex-col data-[orientation=vertical]:items-stretch",
            className
          )}
          {...props}
        >
          {isSingle && (
            <FluidHoverSelection
              data-variant={variant}
              selection={fluid.selection}
              className="cn-toolbar-toggle-group-selection"
            />
          )}
          <FluidHoverHighlight
            data-variant={variant}
            hover={fluid.hover}
            className="cn-toolbar-toggle-group-highlight"
          />
          <ToolbarToggleGroupContext value={toggleContext}>
            {children}
          </ToolbarToggleGroupContext>
        </View>
      </FluidHoverArea>
    </FluidHoverProvider>
  )
}

function ToolbarToggleItem({
  className,
  value,
  size = "default",
  disabled,
  onPress,
  onPressIn,
  onPressOut,
  onHoverIn,
  onHoverOut,
  onLayout,
  ...props
}: React.ComponentProps<typeof Pressable> &
  VariantProps<typeof toolbarButtonVariants> & {
    className?: string
    children?: React.ReactNode
    /** The value the item adds to its toggle group's value when pressed. */
    value: string
  }) {
  const group = React.use(ToolbarToggleGroupContext)
  const feedback = useFeedback()
  const isOn = group?.value.includes(value) ?? false
  const isDisabled = disabled ?? group?.isDisabled
  const toggle = () => {
    feedback(isOn ? "unlatch" : "latch")
    group?.toggle(value, !isOn)
  }
  const { isLit, rowProps } = useFluidRow({
    itemKey: value,
    disabled: isDisabled,
    onActivate: toggle,
    onLayout,
    onPressIn,
    onPressOut,
    onHoverIn,
    onHoverOut,
  })
  return (
    <ToolbarItem
      data-slot="toolbar-toggle-item"
      data-state={isOn ? "on" : "off"}
      accessibilityRole="togglebutton"
      aria-checked={isOn}
      disabled={isDisabled}
      size={size}
      isOn={isOn}
      isLit={isLit}
      // The highlight paints the press, and in a single-select group the
      // sliding selection paints the on fill.
      paintsOwnFill={!group?.isSingle}
      paintsPress={false}
      className={cn("cn-toolbar-toggle-item", className)}
      onPress={(event: GestureResponderEvent) => {
        toggle()
        onPress?.(event)
      }}
      {...rowProps}
      {...props}
    />
  )
}

export {
  Toolbar,
  ToolbarButton,
  ToolbarGroup,
  ToolbarInput,
  ToolbarLink,
  ToolbarSeparator,
  ToolbarToggleGroup,
  ToolbarToggleItem,
  toolbarButtonVariants,
  toolbarVariants,
}
