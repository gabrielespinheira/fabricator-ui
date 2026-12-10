import * as React from "react"
import { IconProvider } from "@fabricator-ui/icons-react-native"
import { useControllableState } from "@rn-primitives/hooks"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"
import {
  Linking,
  Pressable,
  TextInput,
  View,
  type GestureResponderEvent,
} from "react-native"
import Animated, { useAnimatedStyle } from "react-native-reanimated"

import {
  getToolbarAxis,
  getToolbarSeparatorOrientation,
  getToolbarToggleValue,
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
import { useIconStroke } from "@/registry/native/lib/icon-stroke"
import { usePressScale } from "@/registry/native/lib/motion"
import { PressWash, StateFill } from "@/registry/native/lib/press-wash"
import { DensityScope, useControlSize } from "@/registry/native/ui/density"
import { renderTextChildren, TextStyle } from "@/registry/native/ui/text"

// A row or column of commands, icon-only or with labels, in groups split by
// hairlines, as on the website. A press washes the item; a toggle group
// lights one highlight and, in single mode, slides its selection. Arrow-key
// roving has no touch equivalent: VoiceOver and TalkBack read the toolbar
// and each item's name.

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
          {children}
        </View>
      </ToolbarContext>
    </DensityScope>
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
          {renderTextChildren(children)}
        </AnimatedPressable>
      </IconProvider>
    </TextStyle>
  )
}

function ToolbarButton({
  size = "default",
  onPress,
  ...props
}: React.ComponentProps<typeof Pressable> &
  VariantProps<typeof toolbarButtonVariants> & {
    className?: string
    children?: React.ReactNode
  }) {
  const feedback = useFeedback()
  return (
    <ToolbarItem
      data-slot="toolbar-button"
      role="button"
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
  const fluid = useFluidHover({
    selected: isSingle ? current[0] : undefined,
    axis: getToolbarAxis(orientation),
    track: "drag",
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
