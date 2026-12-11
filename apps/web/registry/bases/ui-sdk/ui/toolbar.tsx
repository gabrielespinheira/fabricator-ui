"use client"

// A row or column of commands, icon-only or with labels, in groups split by
// hairlines. It follows the WAI-ARIA toolbar pattern: one Tab stop, arrow
// keys along its orientation, Home and End. Toggle groups inside it are fluid
// hover containers, as ToggleGroup is.
import * as React from "react"
import {
  ToggleGroup as ToggleGroupPrimitive,
  Toggle as TogglePrimitive,
} from "@ui-sdk/react/toggle"
import {
  ToolbarButton as ToolbarButtonPrimitive,
  ToolbarGroup as ToolbarGroupPrimitive,
  ToolbarInput as ToolbarInputPrimitive,
  ToolbarLink as ToolbarLinkPrimitive,
  Toolbar as ToolbarPrimitive,
  ToolbarSeparator as ToolbarSeparatorPrimitive,
} from "@ui-sdk/react/toolbar"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"

import {
  FluidHoverHighlight,
  FluidHoverSelection,
  useFluidHover,
  useMergedRef,
} from "@/registry/bases/ui-sdk/lib/fluid-hover"
import {
  getToolbarAxis,
  type ToolbarOrientation,
} from "@/registry/bases/ui-sdk/lib/toolbar-model"

// A toggle item's slot is the primitive's, so the group finds its items by
// their pressed state.
const TOGGLE_ITEM = "[aria-pressed]"

const toolbarVariants = cva(
  "cn-toolbar group/toolbar flex w-fit max-w-full [scrollbar-width:none] items-center overflow-auto data-[orientation=vertical]:flex-col data-[orientation=vertical]:items-stretch",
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
  "cn-toolbar-button inline-flex shrink-0 items-center justify-center whitespace-nowrap outline-none select-none [&_svg]:pointer-events-none [&_svg]:shrink-0",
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

const ToolbarContext = React.createContext<{
  orientation: ToolbarOrientation
}>({ orientation: "horizontal" })

function Toolbar({
  className,
  variant = "default",
  size = "default",
  orientation = "horizontal",
  ...props
}: React.ComponentProps<typeof ToolbarPrimitive> &
  VariantProps<typeof toolbarVariants>) {
  const context = React.useMemo(() => ({ orientation }), [orientation])
  return (
    <ToolbarContext.Provider value={context}>
      <ToolbarPrimitive
        data-variant={variant}
        data-size={size}
        orientation={orientation}
        className={cn(toolbarVariants({ variant, size }), className)}
        {...props}
      />
    </ToolbarContext.Provider>
  )
}

function ToolbarGroup({
  className,
  ...props
}: React.ComponentProps<typeof ToolbarGroupPrimitive>) {
  return (
    <ToolbarGroupPrimitive
      className={cn(
        "cn-toolbar-group flex shrink-0 items-center group-data-[orientation=vertical]/toolbar:flex-col group-data-[orientation=vertical]/toolbar:items-stretch",
        className
      )}
      {...props}
    />
  )
}

// The primitive runs it across the toolbar.
function ToolbarSeparator({
  className,
  ...props
}: React.ComponentProps<typeof ToolbarSeparatorPrimitive>) {
  return (
    <ToolbarSeparatorPrimitive
      className={cn("cn-toolbar-separator shrink-0", className)}
      {...props}
    />
  )
}

function ToolbarButton({
  className,
  size = "default",
  ...props
}: React.ComponentProps<typeof ToolbarButtonPrimitive> &
  VariantProps<typeof toolbarButtonVariants>) {
  return (
    <ToolbarButtonPrimitive
      data-size={size}
      className={cn(toolbarButtonVariants({ size }), className)}
      {...props}
    />
  )
}

function ToolbarLink({
  className,
  size = "default",
  ...props
}: React.ComponentProps<typeof ToolbarLinkPrimitive> &
  VariantProps<typeof toolbarButtonVariants>) {
  return (
    <ToolbarLinkPrimitive
      data-size={size}
      className={cn(
        toolbarButtonVariants({ size }),
        "cn-toolbar-link",
        className
      )}
      {...props}
    />
  )
}

function ToolbarInput({
  className,
  ...props
}: React.ComponentProps<typeof ToolbarInputPrimitive>) {
  return (
    <ToolbarInputPrimitive
      className={cn("cn-toolbar-input min-w-0 flex-1 outline-none", className)}
      {...props}
    />
  )
}

function ToolbarToggleGroup({
  className,
  children,
  ref,
  ...props
}: Omit<React.ComponentProps<typeof ToggleGroupPrimitive>, "children"> & {
  children?: React.ReactNode
}) {
  const { orientation } = React.useContext(ToolbarContext)
  const isSingle = !props.multiple
  const fluid = useFluidHover<HTMLDivElement>({
    items: TOGGLE_ITEM,
    selected: isSingle ? `${TOGGLE_ITEM}[aria-pressed="true"]` : undefined,
    axis: getToolbarAxis(orientation),
  })
  const mergedRef = useMergedRef(fluid.attach, ref)

  return (
    <ToggleGroupPrimitive
      data-multiple={isSingle ? undefined : ""}
      ref={mergedRef}
      {...fluid.props}
      className={cn(
        "cn-toolbar-toggle-group group/toolbar-toggle-group flex shrink-0 items-center group-data-[orientation=vertical]/toolbar:flex-col group-data-[orientation=vertical]/toolbar:items-stretch",
        className
      )}
      {...props}
    >
      {isSingle && (
        <FluidHoverSelection
          selection={fluid.selection}
          className="cn-toolbar-toggle-group-selection"
        />
      )}
      <FluidHoverHighlight
        hover={fluid.hover}
        className="cn-toolbar-toggle-group-highlight"
      />
      {children}
    </ToggleGroupPrimitive>
  )
}

function ToolbarToggleItem({
  className,
  size = "default",
  value,
  ...props
}: Omit<React.ComponentProps<typeof ToolbarButtonPrimitive>, "value"> &
  VariantProps<typeof toolbarButtonVariants> & {
    /** The value the item adds to its toggle group's value when pressed. */
    value: string
  }) {
  return (
    <ToolbarButtonPrimitive
      data-size={size}
      render={<TogglePrimitive value={value} />}
      className={cn(
        toolbarButtonVariants({ size }),
        "cn-toolbar-toggle-item",
        className
      )}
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
