"use client"

// A row or column of commands, icon-only or with labels, in groups split by
// hairlines. It follows the WAI-ARIA toolbar pattern: one Tab stop, arrow
// keys along its orientation, Home and End. Toggle groups inside it are fluid
// hover containers, as ToggleGroup is, and take Base UI's value API (a list
// of values and `multiple`), the same on every base.
import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"
import { Toolbar as ToolbarPrimitive } from "radix-ui"

import {
  FluidHoverHighlight,
  FluidHoverSelection,
  useFluidHover,
  useMergedRef,
} from "@/registry/bases/radix/lib/fluid-hover"
import {
  getToolbarAxis,
  type ToolbarOrientation,
} from "@/registry/bases/radix/lib/toolbar-model"

const TOGGLE_ITEM = '[data-slot="toolbar-toggle-item"]'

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
}: React.ComponentProps<typeof ToolbarPrimitive.Root> &
  VariantProps<typeof toolbarVariants>) {
  const context = React.useMemo(() => ({ orientation }), [orientation])
  return (
    <ToolbarContext.Provider value={context}>
      <ToolbarPrimitive.Root
        data-slot="toolbar"
        data-variant={variant}
        data-size={size}
        orientation={orientation}
        className={cn(toolbarVariants({ variant, size }), className)}
        {...props}
      />
    </ToolbarContext.Provider>
  )
}

// Radix has no toolbar group: a plain group of the toolbar's items.
function ToolbarGroup({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      role="group"
      data-slot="toolbar-group"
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
}: React.ComponentProps<typeof ToolbarPrimitive.Separator>) {
  return (
    <ToolbarPrimitive.Separator
      data-slot="toolbar-separator"
      className={cn("cn-toolbar-separator shrink-0", className)}
      {...props}
    />
  )
}

function ToolbarButton({
  className,
  size = "default",
  ...props
}: React.ComponentProps<typeof ToolbarPrimitive.Button> &
  VariantProps<typeof toolbarButtonVariants>) {
  return (
    <ToolbarPrimitive.Button
      data-slot="toolbar-button"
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
}: React.ComponentProps<typeof ToolbarPrimitive.Link> &
  VariantProps<typeof toolbarButtonVariants>) {
  return (
    <ToolbarPrimitive.Link
      data-slot="toolbar-link"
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

// Radix has no toolbar input: arrow keys stay in the field, and it keeps its
// own Tab stop.
function ToolbarInput({ className, ...props }: React.ComponentProps<"input">) {
  return (
    <input
      data-slot="toolbar-input"
      className={cn("cn-toolbar-input min-w-0 flex-1 outline-none", className)}
      {...props}
    />
  )
}

function ToolbarToggleGroup({
  className,
  children,
  multiple = false,
  value,
  defaultValue,
  onValueChange,
  ref,
  ...props
}: Omit<
  React.ComponentProps<typeof ToolbarPrimitive.ToggleGroup>,
  "type" | "value" | "defaultValue" | "onValueChange"
> & {
  /** Whether more than one item can be pressed at once. */
  multiple?: boolean
  /** The values of the pressed items. */
  value?: string[]
  /** The values of the items pressed at first, when uncontrolled. */
  defaultValue?: string[]
  /** Called with the values of the pressed items when they change. */
  onValueChange?: (value: string[]) => void
}) {
  const { orientation } = React.useContext(ToolbarContext)
  const fluid = useFluidHover<HTMLDivElement>({
    items: TOGGLE_ITEM,
    selected: multiple ? undefined : `${TOGGLE_ITEM}[data-state="on"]`,
    axis: getToolbarAxis(orientation),
  })
  const mergedRef = useMergedRef(fluid.attach, ref)
  const shared = {
    "data-slot": "toolbar-toggle-group",
    "data-multiple": multiple ? "" : undefined,
    ref: mergedRef,
    ...fluid.props,
    className: cn(
      "cn-toolbar-toggle-group group/toolbar-toggle-group flex shrink-0 items-center group-data-[orientation=vertical]/toolbar:flex-col group-data-[orientation=vertical]/toolbar:items-stretch",
      className
    ),
    ...props,
  }
  const overlays = (
    <>
      {!multiple && (
        <FluidHoverSelection
          selection={fluid.selection}
          className="cn-toolbar-toggle-group-selection"
        />
      )}
      <FluidHoverHighlight
        hover={fluid.hover}
        className="cn-toolbar-toggle-group-highlight"
      />
    </>
  )

  if (multiple) {
    return (
      <ToolbarPrimitive.ToggleGroup
        type="multiple"
        value={value}
        defaultValue={defaultValue}
        onValueChange={onValueChange}
        {...shared}
      >
        {overlays}
        {children}
      </ToolbarPrimitive.ToggleGroup>
    )
  }

  return (
    <ToolbarPrimitive.ToggleGroup
      type="single"
      value={value && (value[0] ?? "")}
      defaultValue={defaultValue?.[0]}
      onValueChange={(next) => onValueChange?.(next ? [next] : [])}
      {...shared}
    >
      {overlays}
      {children}
    </ToolbarPrimitive.ToggleGroup>
  )
}

function ToolbarToggleItem({
  className,
  size = "default",
  ...props
}: React.ComponentProps<typeof ToolbarPrimitive.ToggleItem> &
  VariantProps<typeof toolbarButtonVariants>) {
  return (
    <ToolbarPrimitive.ToggleItem
      data-slot="toolbar-toggle-item"
      data-size={size}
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
