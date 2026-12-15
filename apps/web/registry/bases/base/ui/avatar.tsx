"use client"

import * as React from "react"
import { Avatar as AvatarPrimitive } from "@base-ui/react/avatar"
import { cn } from "cn"

import {
  AvatarGroupLabel,
  useAvatarGroupName,
  useAvatarGroupNames,
  useAvatarGroupParting,
} from "@/registry/bases/base/lib/avatar-group-parting"
import {
  getAvatarTooltipProps,
  getInitials,
} from "@/registry/bases/base/lib/avatar-model"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/registry/bases/base/ui/tooltip"
import { IconPlaceholder } from "@/app/(create)/components/icon-placeholder"

// Fabricator override of the upstream avatar. `src`, `alt` and `fallback` draw
// the image and its fallback, so one element covers the common case; without
// them (and with children) the parts compose as upstream's do. An optional
// `tooltip` names the person on hover and focus. A group parts around the
// avatar a mouse enters or focus reaches, on the settle spring, and shows that
// avatar's name in one label that glides with it (lib/avatar-group-parting,
// registry/styles/fabricator/avatar.css). In a group, `tooltip` gives the
// label its name; its other options apply to an avatar on its own.

type TooltipContentProps = React.ComponentProps<typeof TooltipContent>
type AvatarTooltip = React.ReactNode | TooltipContentProps

// Set by a group: its avatars put their names in its label.
const AvatarGroupNameContext = React.createContext<
  ((id: string, name: React.ReactNode) => () => void) | null
>(null)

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

function getTooltipLabel({ children }: { children?: React.ReactNode }) {
  return typeof children === "string" ? children : undefined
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
  ...props
}: AvatarPrimitive.Root.Props & {
  size?: "default" | "sm" | "lg"
  /** `square` takes the configured corner, for workspaces, teams and logos. */
  shape?: "circle" | "square"
  /** The image. Until it loads, or if it fails, the fallback shows. */
  src?: string
  /** Who it is: names the avatar and gives the fallback its initials. `""` for an avatar beside the name it shows. */
  alt?: string
  /** Shown while the image loads or when it fails. Defaults to the initials of `alt` or a string `tooltip`, then a person icon. */
  fallback?: React.ReactNode
  /** The name on hover and focus: text, a node, `true` for `alt`, or the tooltip content's props. */
  tooltip?: AvatarTooltip
}) {
  const register = React.use(AvatarGroupNameContext)
  const tooltipProps = getAvatarTooltipProps<
    React.ReactNode,
    TooltipContentProps
  >(tooltip, alt, isTooltipContentProps)
  const nameProps = useAvatarGroupName(
    tooltipProps ? register : null,
    tooltipProps?.children
  )
  const label = alt || (tooltipProps && getTooltipLabel(tooltipProps))
  const drawsParts =
    src !== undefined ||
    alt !== undefined ||
    fallback !== undefined ||
    React.Children.count(children) === 0
  const avatar = (
    <AvatarPrimitive.Root
      data-slot="avatar"
      data-size={size}
      data-shape={shape}
      // Named once on the root: an image whose name holds while it loads, fails
      // or shows initials. Focusable with a tooltip, so the name shows on focus.
      {...((tooltipProps || (drawsParts && label)) && {
        role: "img",
        "aria-label": label,
      })}
      {...(tooltipProps && { tabIndex: 0, ...(register && nameProps) })}
      className={cn(
        "cn-avatar group/avatar relative flex shrink-0 select-none after:pointer-events-none after:absolute after:inset-0 after:border after:border-border after:mix-blend-darken dark:after:mix-blend-lighten",
        className
      )}
      {...props}
    >
      {drawsParts && (
        <>
          {src ? <AvatarImage src={src} alt="" /> : null}
          <AvatarFallback aria-hidden={label ? true : undefined}>
            {fallback ?? (getInitials(alt || label) || <AvatarPersonIcon />)}
          </AvatarFallback>
        </>
      )}
      {children}
    </AvatarPrimitive.Root>
  )
  if (!tooltipProps || register) return avatar
  return (
    <Tooltip>
      <TooltipTrigger render={avatar} />
      <TooltipContent {...tooltipProps} />
    </Tooltip>
  )
}

// Someone with no picture and no name to take initials from.
function AvatarPersonIcon() {
  return (
    <IconPlaceholder
      lucide="UserIcon"
      tabler="IconUser"
      hugeicons="UserIcon"
      phosphor="UserIcon"
      remixicon="RiUserLine"
      aria-hidden
    />
  )
}

function AvatarImage({ className, ...props }: AvatarPrimitive.Image.Props) {
  return (
    <AvatarPrimitive.Image
      data-slot="avatar-image"
      className={cn(
        "cn-avatar-image aspect-square size-full object-cover",
        className
      )}
      {...props}
    />
  )
}

function AvatarFallback({
  className,
  ...props
}: AvatarPrimitive.Fallback.Props) {
  return (
    <AvatarPrimitive.Fallback
      data-slot="avatar-fallback"
      className={cn(
        "cn-avatar-fallback flex size-full items-center justify-center",
        className
      )}
      {...props}
    />
  )
}

function AvatarBadge({ className, ...props }: React.ComponentProps<"span">) {
  return (
    <span
      data-slot="avatar-badge"
      className={cn(
        "cn-avatar-badge absolute z-10 inline-flex items-center justify-center select-none",
        className
      )}
      {...props}
    />
  )
}

function AvatarGroup({
  className,
  ref,
  onPointerOver,
  onPointerLeave,
  onFocus,
  onBlur,
  ...props
}: React.ComponentProps<"div">) {
  const { groupProps, group, activeIndex } = useAvatarGroupParting({
    ref,
    onPointerOver,
    onPointerLeave,
    onFocus,
    onBlur,
  })
  const { names, register } = useAvatarGroupNames()
  return (
    <AvatarGroupNameContext value={register}>
      <div
        data-slot="avatar-group"
        className={cn(
          "cn-avatar-group group/avatar-group relative flex *:data-[slot=avatar]:ring-2 *:data-[slot=avatar]:ring-background",
          className
        )}
        {...props}
        {...groupProps}
      />
      <AvatarGroupLabel group={group} activeIndex={activeIndex} names={names} />
    </AvatarGroupNameContext>
  )
}

function AvatarGroupCount({
  className,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="avatar-group-count"
      className={cn(
        "cn-avatar-group-count relative flex shrink-0 items-center justify-center ring-2 ring-background",
        className
      )}
      {...props}
    />
  )
}

export {
  Avatar,
  AvatarImage,
  AvatarFallback,
  AvatarGroup,
  AvatarGroupCount,
  AvatarBadge,
}
