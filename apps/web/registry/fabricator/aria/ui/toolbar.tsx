"use client"

// A row or column of commands, icon-only or with labels, in groups split by
// hairlines. It follows the WAI-ARIA toolbar pattern: one Tab stop, arrow
// keys along its orientation. Toggle groups inside it are fluid hover
// containers, as ToggleGroup is, and take Base UI's value API (a list of
// values and `multiple`), the same on every base.
import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"
import {
  Group as GroupPrimitive,
  Input as InputPrimitive,
  Link as LinkPrimitive,
  Separator as SeparatorPrimitive,
  ToggleButtonGroup as ToggleButtonGroupPrimitive,
  ToggleButton as ToggleButtonPrimitive,
  Button as ToolbarButtonPrimitive,
  Toolbar as ToolbarPrimitive,
  type ButtonProps,
  type GroupProps,
  type InputProps,
  type LinkProps,
  type SeparatorProps,
  type ToggleButtonGroupProps,
  type ToggleButtonProps,
  type ToolbarProps,
} from "react-aria-components"

import {
  FluidHoverHighlight,
  FluidHoverSelection,
  useFluidHover,
  useMergedRef,
} from "@/registry/bases/aria/lib/fluid-hover"
import {
  getToolbarAxis,
  getToolbarSeparatorOrientation,
  isToolbarFieldKey,
  type ToolbarOrientation,
} from "@/registry/bases/aria/lib/toolbar-model"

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
}: Omit<ToolbarProps, "className"> &
  VariantProps<typeof toolbarVariants> & { className?: string }) {
  const context = React.useMemo(() => ({ orientation }), [orientation])
  return (
    <ToolbarContext.Provider value={context}>
      <ToolbarPrimitive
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

function ToolbarGroup({
  className,
  ...props
}: Omit<GroupProps, "className"> & { className?: string }) {
  return (
    <GroupPrimitive
      data-slot="toolbar-group"
      className={cn(
        "cn-toolbar-group flex shrink-0 items-center group-data-[orientation=vertical]/toolbar:flex-col group-data-[orientation=vertical]/toolbar:items-stretch",
        className
      )}
      {...props}
    />
  )
}

// React Aria's toolbar doesn't orient its separators: each runs across the
// toolbar, as the other bases' do.
function ToolbarSeparator({
  className,
  ...props
}: Omit<SeparatorProps, "className"> & { className?: string }) {
  const separatorOrientation = getToolbarSeparatorOrientation(
    React.useContext(ToolbarContext).orientation
  )
  return (
    <SeparatorPrimitive
      data-slot="toolbar-separator"
      elementType="div"
      orientation={separatorOrientation}
      data-orientation={separatorOrientation}
      className={cn("cn-toolbar-separator shrink-0", className)}
      {...props}
    />
  )
}

function ToolbarButton({
  className,
  size = "default",
  ...props
}: Omit<ButtonProps, "className"> &
  VariantProps<typeof toolbarButtonVariants> & { className?: string }) {
  return (
    <ToolbarButtonPrimitive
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
}: Omit<LinkProps, "className"> &
  VariantProps<typeof toolbarButtonVariants> & { className?: string }) {
  return (
    <LinkPrimitive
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

// React Aria's toolbar takes every arrow key along it, before the field sees
// it. A listener on the window runs ahead of React's own, which Next.js
// attaches to the document, and keeps Left and Right for the caret until it
// reaches the field's start or end, as Base UI's toolbar does.
function useToolbarFieldKeys(
  inputRef: React.RefObject<HTMLInputElement | null>,
  orientation: ToolbarOrientation
) {
  React.useEffect(() => {
    const input = inputRef.current
    if (!input) return
    const view = input.ownerDocument.defaultView
    if (!view) return
    const keepKey = (event: KeyboardEvent) => {
      if (event.target !== input) return
      const isKept = isToolbarFieldKey({
        key: event.key,
        orientation,
        selectionStart: input.selectionStart ?? 0,
        selectionEnd: input.selectionEnd ?? 0,
        length: input.value.length,
      })
      if (isKept) event.stopPropagation()
    }
    view.addEventListener("keydown", keepKey, true)
    return () => view.removeEventListener("keydown", keepKey, true)
  }, [inputRef, orientation])
}

function ToolbarInput({
  className,
  ref,
  ...props
}: Omit<InputProps, "className"> & {
  className?: string
  ref?: React.Ref<HTMLInputElement>
}) {
  const { orientation } = React.useContext(ToolbarContext)
  const inputRef = React.useRef<HTMLInputElement>(null)
  const mergedRef = useMergedRef(inputRef, ref)
  useToolbarFieldKeys(inputRef, orientation)

  return (
    <InputPrimitive
      data-slot="toolbar-input"
      ref={mergedRef}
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
  ToggleButtonGroupProps,
  | "className"
  | "children"
  | "selectionMode"
  | "selectedKeys"
  | "defaultSelectedKeys"
  | "onSelectionChange"
> & {
  className?: string
  children?: React.ReactNode
  ref?: React.Ref<HTMLDivElement>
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
    selected: multiple ? undefined : `${TOGGLE_ITEM}[data-selected]`,
    axis: getToolbarAxis(orientation),
  })
  const mergedRef = useMergedRef(fluid.attach, ref)

  return (
    <ToggleButtonGroupPrimitive
      data-slot="toolbar-toggle-group"
      data-multiple={multiple ? "" : undefined}
      ref={mergedRef}
      {...fluid.props}
      orientation={orientation}
      selectionMode={multiple ? "multiple" : "single"}
      selectedKeys={value}
      defaultSelectedKeys={defaultValue}
      onSelectionChange={(keys) => onValueChange?.(Array.from(keys, String))}
      // Inside the toolbar a multiple group is a plain group, where React
      // Aria still writes aria-orientation, which ARIA doesn't allow there.
      render={({ "aria-orientation": ariaOrientation, ...domProps }) => (
        <div
          {...domProps}
          aria-orientation={
            domProps.role === "group" ? undefined : ariaOrientation
          }
        />
      )}
      className={cn(
        "cn-toolbar-toggle-group group/toolbar-toggle-group flex shrink-0 items-center group-data-[orientation=vertical]/toolbar:flex-col group-data-[orientation=vertical]/toolbar:items-stretch",
        className
      )}
      {...props}
    >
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
      {children}
    </ToggleButtonGroupPrimitive>
  )
}

function ToolbarToggleItem({
  className,
  size = "default",
  value,
  ...props
}: Omit<ToggleButtonProps, "className" | "id"> &
  VariantProps<typeof toolbarButtonVariants> & {
    className?: string
    /** The value the item adds to its toggle group's value when pressed. */
    value: string
  }) {
  return (
    <ToggleButtonPrimitive
      data-slot="toolbar-toggle-item"
      data-size={size}
      id={value}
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
