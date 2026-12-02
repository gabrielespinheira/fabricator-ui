import * as React from "react"
import { IconProvider } from "@fabricator-ui/icons-react-native"
import { cn } from "cn"
import {
  Pressable,
  View,
  type GestureResponderEvent,
  type LayoutChangeEvent,
} from "react-native"
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated"
import { useCSSVariable } from "uniwind"

import { getTouchSlop } from "@/registry/native/lib/density-scale"
import { useFeedback } from "@/registry/native/lib/feedback"
import {
  FluidHoverArea,
  FluidHoverProvider,
  FluidHoverSelection,
  useFluidHover,
  useFluidRow,
} from "@/registry/native/lib/fluid-hover"
import { useMotion, useMotionSprings } from "@/registry/native/lib/motion"
import { parseNumber } from "@/registry/native/lib/motion-tokens"
import { Text, TextStyle } from "@/registry/native/ui/text"

// Bottom Nav: a phone app's tab bar, for a screen that draws its own rather
// than the App Shell's. The current tab opens to show its name on a pill that
// slides between tabs, the others close to their icons, and the icon pops as
// it is picked. Names stay readable to screen readers when closed. Tabs are
// buttons (BottomNavItem) or links (BottomNavLink, which leaves navigation to
// the app's router); mark the current one with `active`.

const BottomNavKeyContext = React.createContext<string | undefined>(undefined)

function BottomNav({
  className,
  children,
  ...props
}: React.ComponentProps<typeof View> & { className?: string }) {
  const items = React.Children.toArray(children).filter(React.isValidElement)
  const selected = items.findIndex(
    (child) => (child.props as { active?: boolean }).active
  )
  // One pill slides under the current tab on the selection springs, and
  // follows its width as the name opens. Dragging across the bar moves a
  // highlight; letting go picks the tab under the finger.
  const fluid = useFluidHover({
    selected: selected >= 0 ? String(selected) : undefined,
    axis: "x",
    track: "drag",
  })
  return (
    <FluidHoverProvider fluid={fluid}>
      <FluidHoverArea fluid={fluid}>
        <View
          ref={fluid.attach}
          data-slot="bottom-nav"
          role="tablist"
          className={cn(
            "cn-bottom-nav relative flex-row items-center self-center",
            className
          )}
          {...props}
        >
          <FluidHoverSelection
            selection={fluid.selection}
            className="cn-bottom-nav-selection"
          />
          {items.map((child, index) => (
            <BottomNavKeyContext key={child.key ?? index} value={String(index)}>
              {child}
            </BottomNavKeyContext>
          ))}
        </View>
      </FluidHoverArea>
    </FluidHoverProvider>
  )
}

type BottomNavItemProps = Omit<
  React.ComponentProps<typeof Pressable>,
  "children" | "className" | "onPress" | "role"
> & {
  className?: string
  /** A press, or letting go over the tab after a drag across the bar. */
  onPress?: (event?: GestureResponderEvent) => void
  /** The current tab: it opens to show its name. */
  active?: boolean
  icon: React.ReactNode
  /** The tab's name, shown when active and always read out. */
  label: string
}

/** The name opens to its width on the soft spring as the tab becomes current. */
function BottomNavLabel({ label, isOpen }: { label: string; isOpen: boolean }) {
  const { springs } = useMotionSprings()
  const gap = parseNumber(useCSSVariable("--density-8"), 8)
  const [width, setWidth] = React.useState(0)
  const open = useSharedValue(isOpen ? 1 : 0)
  React.useEffect(() => {
    const target = isOpen ? 1 : 0
    open.set(
      springs ? withSpring(target, { ...springs.soft, mass: 1 }) : target
    )
  }, [isOpen, open, springs])
  const style = useAnimatedStyle(() => {
    const progress = Math.max(open.value, 0)
    return {
      width: width * progress,
      marginStart: gap * progress,
      opacity: Math.min(progress, 1),
    }
  })
  return (
    <Animated.View
      data-slot="bottom-nav-label-frame"
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      className="cn-bottom-nav-label-frame overflow-hidden"
      style={style}
    >
      {/* Measured on its own line, outside the frame's width. */}
      <View
        className="absolute top-0 left-0 opacity-0"
        style={{ width: 1000 }}
        pointerEvents="none"
      >
        <Text
          className="cn-bottom-nav-label self-start"
          numberOfLines={1}
          onLayout={(event: LayoutChangeEvent) =>
            setWidth(Math.ceil(event.nativeEvent.layout.width))
          }
        >
          {label}
        </Text>
      </View>
      <Text className="cn-bottom-nav-label" numberOfLines={1} style={{ width }}>
        {label}
      </Text>
    </Animated.View>
  )
}

function BottomNavTab({
  role,
  active = false,
  icon,
  label,
  className,
  onPress,
  onPressIn,
  onPressOut,
  onLayout,
  onHoverIn,
  onHoverOut,
  disabled,
  ...props
}: BottomNavItemProps & { role: "tab" | "link" }) {
  const key = React.use(BottomNavKeyContext)
  const feedback = useFeedback()
  const pressMotion = useMotion("feedback")
  const { springs } = useMotionSprings()
  const [height, iconSize] = useCSSVariable([
    "--density-40",
    "--density-icon-16",
  ])
  // Pressing squashes the icon; letting go pops it back on the pop spring,
  // so picking a tab lands with a bounce.
  const scale = useSharedValue(1)
  const iconStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }))
  const press = (event?: GestureResponderEvent) => {
    feedback("tap")
    onPress?.(event)
  }
  const { rowProps } = useFluidRow({
    itemKey: key,
    disabled,
    onActivate: () => press(),
    onLayout,
    onPressIn: (event: GestureResponderEvent) => {
      if (!pressMotion.isReduced) {
        scale.set(
          withTiming(0.85, {
            duration: pressMotion.enterMs,
            easing: pressMotion.feedbackEasing,
          })
        )
      }
      onPressIn?.(event)
    },
    onPressOut: (event: GestureResponderEvent) => {
      scale.set(springs ? withSpring(1, { ...springs.pop, mass: 1 }) : 1)
      onPressOut?.(event)
    },
    onHoverIn,
    onHoverOut,
  })
  return (
    <Pressable
      data-slot="bottom-nav-item"
      data-active={active}
      role={role}
      aria-selected={role === "tab" ? active : undefined}
      accessibilityLabel={label}
      accessibilityState={{ selected: active, disabled: Boolean(disabled) }}
      disabled={disabled}
      hitSlop={getTouchSlop(parseNumber(height, 40))}
      className={cn(
        "cn-bottom-nav-item flex-row items-center justify-center disabled:opacity-50",
        className
      )}
      onPress={press}
      {...rowProps}
      {...props}
    >
      <Animated.View
        data-slot="bottom-nav-icon"
        importantForAccessibility="no-hide-descendants"
        accessibilityElementsHidden
        className="cn-bottom-nav-icon shrink-0 items-center justify-center"
        style={iconStyle}
      >
        <TextStyle
          eases
          className={active ? "text-foreground" : "text-muted-foreground"}
        >
          <IconProvider
            size={parseNumber(iconSize, 16) + 4}
            strokeWidth={active ? 2.15 : 1.9}
          >
            {icon}
          </IconProvider>
        </TextStyle>
      </Animated.View>
      <BottomNavLabel label={label} isOpen={active} />
    </Pressable>
  )
}

/** A tab that acts in place, such as switching a view. */
function BottomNavItem(props: BottomNavItemProps) {
  return <BottomNavTab role="tab" {...props} />
}

/** A tab that goes to a screen: `onPress` hands it to the app's router. */
function BottomNavLink(props: BottomNavItemProps) {
  return <BottomNavTab role="link" {...props} />
}

export { BottomNav, BottomNavItem, BottomNavLink }
