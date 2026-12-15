import * as React from "react"
import { IconProvider, UserIcon } from "@fabricator-ui/icons-react-native"
import { cva } from "class-variance-authority"
import { cn } from "cn"
import { Image, View, type ImageSourcePropType } from "react-native"
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated"
import { useCSSVariable } from "uniwind"

import {
  getAvatarTooltipProps,
  getInitials,
} from "@/registry/fabricator/shared/lib/avatar-model"
import { getAvatarPart } from "@/registry/native/lib/avatar-group-model"
import { useMotion } from "@/registry/native/lib/motion"
import { parseNumber } from "@/registry/native/lib/motion-tokens"
import { renderTextChildren, TextStyle } from "@/registry/native/ui/text"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/registry/native/ui/tooltip"

type AvatarSize = "default" | "sm" | "lg"
type AvatarShape = "circle" | "square"
type ImageLoadingStatus = "idle" | "loading" | "loaded" | "error"

// React Native has no group-data-*: parts read the avatar's size and corner
// from here, and the fallback reads whether the image has loaded.
const AvatarContext = React.createContext<{
  size: AvatarSize
  shape: AvatarShape
  corner: AvatarCorner
  status: ImageLoadingStatus
  setStatus: (status: ImageLoadingStatus) => void
}>({
  size: "default",
  shape: "circle",
  corner: { size: 32, radius: 16, style: undefined },
  status: "idle",
  setStatus: () => {},
})

// The group's size and shape for its count: the website reads them with
// group-has-data-*.
const AvatarGroupContext = React.createContext<{
  size: AvatarSize
  shape: AvatarShape
}>({ size: "default", shape: "circle" })

// Marks which of a group's avatars is held, so the others part around it.
const AvatarGroupPartingContext = React.createContext<
  ((index: number, isActive: boolean) => void) | null
>(null)
const AvatarGroupItemContext = React.createContext<number | null>(null)

// The website's geometry: avatars overlap by a third of their size, and while
// one is held it lifts 3pt and grows to 1.06 as the others slide a quarter of
// their size away from it.
const PART_LIFT = -3
const PART_SCALE = 1.06
// Each item's border-2 ring, which a margin has to take in to overlap as much.
const ITEM_RING = 2

const AVATAR_SIZE_TOKEN: Record<AvatarSize, string> = {
  default: "--density-32",
  sm: "--density-24",
  lg: "--density-40",
}

type TooltipContentProps = React.ComponentProps<typeof TooltipContent>
type AvatarTooltip = React.ReactNode | TooltipContentProps

// A plain object is the tooltip content's props; anything else is content.
function isTooltipContentProps(
  value: AvatarTooltip
): value is TooltipContentProps {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value) &&
    !React.isValidElement(value) &&
    !(Symbol.iterator in value) &&
    !("then" in value)
  )
}

type AvatarCorner = {
  size: number
  radius: number
  // A square's corner, which the parts take over their round class. A circle
  // keeps the style map's rounded-full.
  style:
    | { borderRadius: number; borderCurve: "circular" | "continuous" }
    | undefined
}

// The website's corners: a circle, or for `square` the control corner (the
// inner one at sm), never rounder than a circle. React Native has no calc(),
// so the parts get it as a style.
function useAvatarCorner(size: AvatarSize, shape: AvatarShape): AvatarCorner {
  const avatarSize = parseNumber(useCSSVariable(AVATAR_SIZE_TOKEN[size]), 32)
  const control = parseNumber(
    useCSSVariable(size === "sm" ? "--radius-inner" : "--radius-control"),
    8
  )
  const curve = useCSSVariable("--corner-curve")
  if (shape === "circle")
    return { size: avatarSize, radius: avatarSize / 2, style: undefined }
  const radius = Math.min(control, avatarSize / 2)
  return {
    size: avatarSize,
    radius,
    style: {
      borderRadius: radius,
      borderCurve: curve === "continuous" ? "continuous" : "circular",
    },
  }
}

const avatarFallbackTextVariants = cva("cn-avatar-fallback-text", {
  variants: {
    size: {
      default: "cn-avatar-fallback-text-size-default",
      sm: "cn-avatar-fallback-text-size-sm",
      lg: "cn-avatar-fallback-text-size-lg",
    },
  },
})

// The person icon a fallback shows with no initials, at the size's icon step.
const FALLBACK_ICON_TOKEN: Record<AvatarSize, string> = {
  default: "--density-icon-16",
  sm: "--density-icon-12",
  lg: "--density-icon-18",
}

// The badge's outer size, its border included (registry/styles/native/avatar.css).
const BADGE_SIZE: Record<AvatarSize, number> = { default: 14, sm: 12, lg: 16 }

const COUNT_ICON_TOKEN: Record<AvatarSize, string> = {
  default: "--density-icon-16",
  sm: "--density-12",
  lg: "--density-20",
}

function Avatar({
  className,
  size = "default",
  shape = "circle",
  src,
  alt,
  fallback,
  tooltip,
  children,
  style,
  ...props
}: React.ComponentProps<typeof View> & {
  size?: "default" | "sm" | "lg"
  /** `square` takes the configured corner, for workspaces, teams and logos. */
  shape?: "circle" | "square"
  /** The image. Until it loads, or if it fails, the fallback shows. */
  src?: string
  /** Who it is: names the avatar and gives the fallback its initials. `""` for an avatar beside the name it shows. */
  alt?: string
  /** Shown while the image loads or when it fails. Defaults to the initials of `alt` or a string `tooltip`, then a person icon. */
  fallback?: React.ReactNode
  /** The name on a long press: text, a node, `true` for `alt`, or the tooltip content's props. */
  tooltip?: AvatarTooltip
}) {
  const [status, setStatus] = React.useState<ImageLoadingStatus>("idle")
  const corner = useAvatarCorner(size, shape)
  const context = React.useMemo(
    () => ({ size, shape, corner, status, setStatus }),
    [size, shape, corner.radius, corner.size, corner.style?.borderCurve, status]
  )
  const tooltipProps = getAvatarTooltipProps<
    React.ReactNode,
    TooltipContentProps
  >(tooltip, alt, isTooltipContentProps)
  const tooltipLabel =
    typeof tooltipProps?.children === "string"
      ? tooltipProps.children
      : undefined
  const label = alt || tooltipLabel
  const drawsParts =
    src !== undefined ||
    alt !== undefined ||
    fallback !== undefined ||
    React.Children.count(children) === 0
  const avatar = (
    <View
      data-slot="avatar"
      data-size={size}
      data-shape={shape}
      // Named once on the root, as on the website; with a tooltip the trigger
      // that wraps it carries the name instead.
      {...(!tooltipProps &&
        drawsParts &&
        label && {
          accessible: true,
          accessibilityRole: "image" as const,
          accessibilityLabel: label,
        })}
      className={cn("cn-avatar relative shrink-0 flex-row", className)}
      style={[corner.style, style]}
      {...props}
    >
      {drawsParts ? (
        <>
          {src ? <AvatarImage src={src} alt="" /> : null}
          <AvatarFallback>
            {fallback ??
              (getInitials(label) || <UserIcon accessibilityElementsHidden />)}
          </AvatarFallback>
        </>
      ) : null}
      {renderTextChildren(children)}
      <View
        pointerEvents="none"
        className="cn-avatar-edge absolute inset-0"
        style={corner.style}
      />
    </View>
  )
  return (
    <AvatarContext value={context}>
      {tooltipProps ? (
        <AvatarWithTooltip tooltipProps={tooltipProps} label={label}>
          {avatar}
        </AvatarWithTooltip>
      ) : (
        avatar
      )}
    </AvatarContext>
  )
}

// A long press shows the name, as the website's hover does, and screen readers
// read it from the trigger's label. In a group the others part around the
// avatar while it's held and while its name shows.
function AvatarWithTooltip({
  tooltipProps,
  label,
  children,
}: {
  tooltipProps: TooltipContentProps | { children: React.ReactNode }
  label: string | undefined
  children: React.ReactNode
}) {
  const setActive = React.use(AvatarGroupPartingContext)
  const index = React.use(AvatarGroupItemContext)
  const [isPressed, setIsPressed] = React.useState(false)
  const [isOpen, setIsOpen] = React.useState(false)
  const isActive = isPressed || isOpen
  React.useEffect(() => {
    if (!setActive || index === null || !isActive) return
    setActive(index, true)
    return () => setActive(index, false)
  }, [index, isActive, setActive])

  return (
    <Tooltip onOpenChange={setIsOpen}>
      <TooltipTrigger
        accessibilityRole="image"
        accessibilityLabel={label}
        onPressIn={() => setIsPressed(true)}
        onPressOut={() => setIsPressed(false)}
      >
        {children}
      </TooltipTrigger>
      <TooltipContent {...tooltipProps} />
    </Tooltip>
  )
}

function getImageKey(src?: string, source?: ImageSourcePropType) {
  if (src) return src
  if (source === undefined || typeof source === "number") return source
  return ("length" in source ? source[0] : source)?.uri
}

function AvatarImage({
  className,
  src,
  source,
  onLoad,
  onError,
  onLoadingStatusChange,
  style,
  ...props
}: React.ComponentProps<typeof Image> & {
  onLoadingStatusChange?: (status: ImageLoadingStatus) => void
}) {
  const { status, setStatus, corner } = React.use(AvatarContext)
  const imageKey = getImageKey(src, source)

  // A layout effect, so a cached image's onLoad can't land before this reset.
  React.useLayoutEffect(() => {
    setStatus(imageKey === undefined ? "error" : "loading")
  }, [imageKey, setStatus])

  const statusListener = React.useRef(onLoadingStatusChange)
  React.useLayoutEffect(() => {
    statusListener.current = onLoadingStatusChange
  })
  React.useLayoutEffect(() => {
    if (status !== "idle") statusListener.current?.(status)
  }, [status])

  if (imageKey === undefined) return null
  // The image has to be mounted to load: it stays under the fallback until then.
  return (
    <Image
      data-slot="avatar-image"
      src={src}
      source={source}
      className={cn("cn-avatar-image absolute inset-0 size-full", className)}
      style={[corner.style, style]}
      onLoad={(event) => {
        setStatus("loaded")
        onLoad?.(event)
      }}
      onError={(event) => {
        setStatus("error")
        onError?.(event)
      }}
      {...props}
    />
  )
}

function AvatarFallback({
  className,
  delay,
  children,
  style,
  ...props
}: React.ComponentProps<typeof View> & {
  delay?: number
}) {
  const { size, status, corner } = React.use(AvatarContext)
  const [isDelayOver, setIsDelayOver] = React.useState(delay === undefined)
  React.useEffect(() => {
    if (delay === undefined) return
    const timer = setTimeout(() => setIsDelayOver(true), delay)
    return () => clearTimeout(timer)
  }, [delay])

  const iconSize = parseNumber(useCSSVariable(FALLBACK_ICON_TOKEN[size]), 16)
  if (status === "loaded" || !isDelayOver) return null
  return (
    <TextStyle className={avatarFallbackTextVariants({ size })}>
      <IconProvider size={iconSize}>
        <View
          data-slot="avatar-fallback"
          className={cn(
            "cn-avatar-fallback size-full items-center justify-center",
            className
          )}
          style={[corner.style, style]}
          {...props}
        >
          {renderTextChildren(children)}
        </View>
      </IconProvider>
    </TextStyle>
  )
}

function AvatarBadge({
  className,
  children,
  style,
  ...props
}: React.ComponentProps<typeof View>) {
  const { size, corner } = React.use(AvatarContext)
  // On a square, the dot's centre sits where the corner curves, as on the
  // website; a circle keeps the style map's place on its rim.
  const inset = corner.style
    ? corner.radius * (1 - Math.SQRT1_2) - BADGE_SIZE[size] / 2
    : undefined
  return (
    <TextStyle className="cn-avatar-badge-text">
      <IconProvider size={size === "lg" ? 10 : 8}>
        <View
          data-slot="avatar-badge"
          data-size={size}
          className={cn(
            "cn-avatar-badge absolute z-10 items-center justify-center",
            className
          )}
          style={[
            inset === undefined ? null : { end: inset, bottom: inset },
            style,
          ]}
          {...props}
        >
          {size === "sm" ? null : renderTextChildren(children)}
        </View>
      </IconProvider>
    </TextStyle>
  )
}

function AvatarGroup({
  className,
  children,
  ...props
}: React.ComponentProps<typeof View>) {
  const items = React.Children.toArray(children)
  const avatars = items.flatMap((item) =>
    React.isValidElement<{ size?: AvatarSize; shape?: AvatarShape }>(item) &&
    item.type === Avatar
      ? [item.props]
      : []
  )
  const size = avatars.find((avatar) => avatar.size)?.size ?? "default"
  const shape = avatars.find((avatar) => avatar.shape)?.shape ?? "circle"
  const group = React.useMemo(() => ({ size, shape }), [size, shape])
  const [activeIndex, setActiveIndex] = React.useState<number | null>(null)
  const setActive = React.useCallback(
    (index: number, isActive: boolean) =>
      setActiveIndex((current) =>
        isActive ? index : current === index ? null : current
      ),
    []
  )
  return (
    <AvatarGroupContext value={group}>
      <AvatarGroupPartingContext value={setActive}>
        <View
          data-slot="avatar-group"
          className={cn("cn-avatar-group flex-row items-center", className)}
          {...props}
        >
          {/* No -space-x-* or ring-* here: a bordered wrapper overlaps its neighbour. */}
          {items.map((item, index) => (
            <AvatarGroupItem
              key={React.isValidElement(item) ? item.key : index}
              index={index}
              activeIndex={activeIndex}
            >
              {item}
            </AvatarGroupItem>
          ))}
        </View>
      </AvatarGroupPartingContext>
    </AvatarGroupContext>
  )
}

// Springs to its place in the parting on the settle role, both ways, as the
// website does. Reduced motion and motion off keep the held avatar in front and
// drop the moves.
function AvatarGroupItem({
  index,
  activeIndex,
  children,
}: {
  index: number
  activeIndex: number | null
  children: React.ReactNode
}) {
  const motion = useMotion("settle")
  const { size, shape } = React.use(AvatarGroupContext)
  const corner = useAvatarCorner(size, shape)
  const avatarSize = corner.size
  const part = getAvatarPart(index, activeIndex)
  const isStill = motion.isReduced || motion.isOff
  const shift = useSharedValue(0)
  const lift = useSharedValue(0)
  React.useEffect(() => {
    const isParting = activeIndex !== null
    const config = {
      duration: isParting ? motion.enterMs : motion.exitMs,
      easing: motion.settleEasing,
    }
    const distance = isStill ? 0 : (part.shift * avatarSize) / 4
    shift.set(withTiming(distance, config))
    lift.set(withTiming(isStill || !part.isLifted ? 0 : 1, config))
  }, [
    activeIndex,
    avatarSize,
    isStill,
    lift,
    motion,
    part.isLifted,
    part.shift,
    shift,
  ])
  const style = useAnimatedStyle(() => ({
    transform: [
      { translateX: shift.get() },
      { translateY: lift.get() * PART_LIFT },
      { scale: 1 + lift.get() * (PART_SCALE - 1) },
    ],
  }))
  const overlap = index === 0 ? 0 : avatarSize / 3 + ITEM_RING * 2
  return (
    <AvatarGroupItemContext value={index}>
      <Animated.View
        className="cn-avatar-group-item"
        style={[
          style,
          { marginStart: -overlap, zIndex: part.isLifted ? 10 : 0 },
          // The ring hugs a square's corner, one ring wider.
          corner.style && {
            borderRadius: corner.radius + ITEM_RING,
            borderCurve: corner.style.borderCurve,
          },
        ]}
      >
        {children}
      </Animated.View>
    </AvatarGroupItemContext>
  )
}

function AvatarGroupCount({
  className,
  children,
  style,
  ...props
}: React.ComponentProps<typeof View>) {
  const { size, shape } = React.use(AvatarGroupContext)
  const corner = useAvatarCorner(size, shape)
  const iconSize = parseNumber(useCSSVariable(COUNT_ICON_TOKEN[size]), 16)
  return (
    <TextStyle className="cn-avatar-group-count-text">
      <IconProvider size={iconSize}>
        <View
          data-slot="avatar-group-count"
          data-size={size}
          className={cn(
            "cn-avatar-group-count relative shrink-0 items-center justify-center",
            className
          )}
          style={[corner.style, style]}
          {...props}
        >
          {renderTextChildren(children)}
        </View>
      </IconProvider>
    </TextStyle>
  )
}

export {
  Avatar,
  AvatarBadge,
  AvatarFallback,
  AvatarGroup,
  AvatarGroupCount,
  AvatarImage,
}
