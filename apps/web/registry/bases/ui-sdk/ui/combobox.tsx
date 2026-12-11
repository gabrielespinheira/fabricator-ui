"use client"

import * as React from "react"
import * as ComboboxPrimitive from "@ui-sdk/react/combobox"
import { cn } from "cn"

import {
  ComboboxGroupItemsContext,
  ComboboxRoot,
  ComboboxAnchorsContext,
  renderListEntries,
  type ItemRender,
  type ValueRender,
} from "@/registry/bases/ui-sdk/lib/combobox-root"
import {
  FluidHoverHighlight,
  FluidHoverSelection,
  useFluidHover,
  useMergedRef,
} from "@/registry/bases/ui-sdk/lib/fluid-hover"
import {
  toOffset,
  useAnchor,
  type WithPopupDialect,
} from "@/registry/bases/ui-sdk/lib/popup-dialect"
import { Button } from "@/registry/bases/ui-sdk/ui/button"
import { useDensity } from "@/registry/bases/ui-sdk/ui/density"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
} from "@/registry/bases/ui-sdk/ui/input-group"
import { IconPlaceholder } from "@/app/(create)/components/icon-placeholder"

// Fabricator override of the upstream combobox: the list is a fluid hover
// container, so one highlight glides between items (keyboard navigation from
// the primitive moves the same highlight). In single selection the selected
// item's background slides when the selection changes.
//
// Its popup takes the density of the nearest DensityProvider
// (registry/fabricator/density.ts). UI SDK opens it in the browser's top
// layer, so there is no portal, positioner or z-index.
//
// Base UI's API (contract 1): `items` are the items themselves or groups of
// them, the value is the picked item, and a function child gets each item
// (lib/combobox-root).
const COMBOBOX_SELECTED =
  '[data-slot="combobox-list"]:not([aria-multiselectable="true"]) [data-selected]'

const Combobox = ComboboxRoot

const ComboboxInsideContentContext = React.createContext(false)

/** Tells the root an input is outside the popup, so it anchors there. */
function useRegisterInputOutside() {
  const isInsideContent = React.useContext(ComboboxInsideContentContext)
  const { setHasInputOutside } = React.useContext(ComboboxAnchorsContext)

  React.useEffect(() => {
    if (isInsideContent) return
    setHasInputOutside(true)
    return () => setHasInputOutside(false)
  }, [isInsideContent, setHasInputOutside])
}

function ComboboxValue({
  children,
  ...props
}: Omit<
  React.ComponentProps<typeof ComboboxPrimitive.ComboboxValue>,
  "children"
> & {
  children?: React.ReactNode | ValueRender
}) {
  return (
    <ComboboxPrimitive.ComboboxValue {...props}>
      {typeof children === "function"
        ? (state) => children(state.value)
        : children}
    </ComboboxPrimitive.ComboboxValue>
  )
}

function ComboboxTrigger({
  className,
  children,
  ref,
  ...props
}: Omit<
  React.ComponentProps<typeof ComboboxPrimitive.ComboboxTrigger>,
  "children"
> & {
  children?: React.ReactNode
}) {
  const { setTrigger } = React.useContext(ComboboxAnchorsContext)
  const mergedRef = useMergedRef(ref, setTrigger)

  return (
    <ComboboxPrimitive.ComboboxTrigger
      ref={mergedRef}
      className={cn("cn-combobox-trigger", className)}
      {...props}
    >
      {children}
      <IconPlaceholder
        lucide="ChevronDownIcon"
        tabler="IconChevronDown"
        hugeicons="ArrowDown01Icon"
        phosphor="CaretDownIcon"
        remixicon="RiArrowDownSLine"
        className="cn-combobox-trigger-icon pointer-events-none"
      />
    </ComboboxPrimitive.ComboboxTrigger>
  )
}

function ComboboxClear({
  className,
  ...props
}: React.ComponentProps<typeof ComboboxPrimitive.ComboboxClear>) {
  return (
    <ComboboxPrimitive.ComboboxClear
      render={<InputGroupButton variant="ghost" size="icon-xs" />}
      className={cn("cn-combobox-clear", className)}
      {...props}
    >
      <IconPlaceholder
        lucide="XIcon"
        tabler="IconX"
        hugeicons="Cancel01Icon"
        phosphor="XIcon"
        remixicon="RiCloseLine"
        className="cn-combobox-clear-icon pointer-events-none"
      />
    </ComboboxPrimitive.ComboboxClear>
  )
}

function ComboboxInput({
  className,
  children,
  disabled = false,
  showTrigger = true,
  showClear = false,
  ...props
}: React.ComponentProps<typeof ComboboxPrimitive.ComboboxInput> & {
  children?: React.ReactNode
  showTrigger?: boolean
  showClear?: boolean
}) {
  useRegisterInputOutside()

  return (
    <InputGroup className={cn("cn-combobox-input w-auto", className)}>
      <ComboboxPrimitive.ComboboxInput
        disabled={disabled}
        render={
          <input
            data-slot="input-group-control"
            className="cn-input cn-input-group-input w-full min-w-0 flex-1 outline-none placeholder:text-muted-foreground disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50"
          />
        }
        {...props}
      />
      <InputGroupAddon align="inline-end">
        {showTrigger && (
          <ComboboxPrimitive.ComboboxTrigger
            render={<InputGroupButton size="icon-xs" variant="ghost" />}
            className="cn-combobox-trigger group-has-data-[slot=combobox-clear]/input-group:hidden data-pressed:bg-transparent"
            disabled={disabled}
          >
            <IconPlaceholder
              lucide="ChevronDownIcon"
              tabler="IconChevronDown"
              hugeicons="ArrowDown01Icon"
              phosphor="CaretDownIcon"
              remixicon="RiArrowDownSLine"
              className="cn-combobox-trigger-icon pointer-events-none"
            />
          </ComboboxPrimitive.ComboboxTrigger>
        )}
        {showClear && <ComboboxClear disabled={disabled} />}
      </InputGroupAddon>
      {children}
    </InputGroup>
  )
}

function ComboboxContent({
  className,
  side = "bottom",
  sideOffset = 6,
  align = "start",
  alignOffset = 0,
  anchor,
  ...props
}: WithPopupDialect<
  React.ComponentProps<typeof ComboboxPrimitive.ComboboxContent>,
  "anchor" | "sideOffset" | "alignOffset"
>) {
  const density = useDensity()
  const { trigger, hasInputOutside } = React.useContext(ComboboxAnchorsContext)
  const resolvedAnchor = useAnchor(
    anchor ?? (hasInputOutside ? undefined : trigger)
  )

  return (
    <ComboboxInsideContentContext value={true}>
      <ComboboxPrimitive.ComboboxContent
        data-density={density}
        side={side}
        sideOffset={toOffset(sideOffset)}
        align={align}
        alignOffset={toOffset(alignOffset)}
        anchor={resolvedAnchor}
        data-chips={!!anchor}
        className={cn(
          "cn-combobox-content cn-combobox-content-logical cn-menu-target cn-menu-translucent group/combobox-content relative max-h-(--available-height) w-(--anchor-width) max-w-(--available-width) min-w-[calc(var(--anchor-width)+--spacing(7))] origin-(--transform-origin) data-[chips=true]:min-w-(--anchor-width)",
          className
        )}
        {...props}
      />
    </ComboboxInsideContentContext>
  )
}

function ComboboxList({
  className,
  children,
  ref,
  ...props
}: Omit<
  React.ComponentProps<typeof ComboboxPrimitive.ComboboxList>,
  "children"
> & {
  children?: React.ReactNode | ItemRender
}) {
  const fluid = useFluidHover<HTMLDivElement>({
    items: '[role="option"]',
    highlighted: "[data-highlighted]",
    selected: COMBOBOX_SELECTED,
  })
  const mergedRef = useMergedRef(fluid.attach, ref)

  return (
    <ComboboxPrimitive.ComboboxList
      className={cn(
        "cn-combobox-list overflow-y-auto overscroll-contain [--available-height:inherit]",
        className
      )}
      ref={mergedRef}
      {...fluid.props}
      {...props}
    >
      {(state) => (
        <>
          <FluidHoverSelection selection={fluid.selection} />
          <FluidHoverHighlight hover={fluid.hover} />
          {typeof children === "function"
            ? renderListEntries(state.items, children)
            : children}
        </>
      )}
    </ComboboxPrimitive.ComboboxList>
  )
}

function ComboboxCollection({ children }: { children: ItemRender }) {
  const items = React.use(ComboboxGroupItemsContext)
  return items.map((item, index) => children(item, index))
}

function ComboboxItem({
  className,
  children,
  ...props
}: Omit<
  React.ComponentProps<typeof ComboboxPrimitive.ComboboxItem<unknown>>,
  "children"
> & {
  children?: React.ReactNode
}) {
  return (
    <ComboboxPrimitive.ComboboxItem<unknown>
      className={cn(
        "cn-combobox-item relative flex w-full items-center outline-hidden select-none data-disabled:pointer-events-none data-disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0",
        className
      )}
      {...props}
    >
      {children}
      <ComboboxPrimitive.ComboboxItemIndicator className="cn-combobox-item-indicator">
        <IconPlaceholder
          lucide="CheckIcon"
          tabler="IconCheck"
          hugeicons="Tick02Icon"
          phosphor="CheckIcon"
          remixicon="RiCheckLine"
          className="cn-combobox-item-indicator-icon pointer-events-none"
        />
      </ComboboxPrimitive.ComboboxItemIndicator>
    </ComboboxPrimitive.ComboboxItem>
  )
}

function ComboboxGroup({
  className,
  items = [],
  ...props
}: React.ComponentProps<typeof ComboboxPrimitive.ComboboxGroup> & {
  items?: readonly unknown[]
}) {
  return (
    <ComboboxGroupItemsContext value={items}>
      <ComboboxPrimitive.ComboboxGroup
        className={cn("cn-combobox-group", className)}
        {...props}
      />
    </ComboboxGroupItemsContext>
  )
}

function ComboboxLabel({
  className,
  ...props
}: React.ComponentProps<typeof ComboboxPrimitive.ComboboxGroupLabel>) {
  return (
    <ComboboxPrimitive.ComboboxGroupLabel
      className={cn("cn-combobox-label", className)}
      {...props}
    />
  )
}

function ComboboxEmpty({
  className,
  ...props
}: React.ComponentProps<typeof ComboboxPrimitive.ComboboxEmpty>) {
  return (
    <ComboboxPrimitive.ComboboxEmpty
      className={cn("cn-combobox-empty", className)}
      {...props}
    />
  )
}

function ComboboxSeparator({
  className,
  ...props
}: React.ComponentProps<typeof ComboboxPrimitive.ComboboxSeparator>) {
  return (
    <ComboboxPrimitive.ComboboxSeparator
      className={cn("cn-combobox-separator", className)}
      {...props}
    />
  )
}

function ComboboxChips({
  className,
  ...props
}: React.ComponentProps<typeof ComboboxPrimitive.ComboboxChips>) {
  return (
    <ComboboxPrimitive.ComboboxChips
      className={cn("cn-combobox-chips", className)}
      {...props}
    />
  )
}

// Base UI's chips know their value from their order (contract 1). UI SDK's
// need it, so a chip without `value` stands for the text it shows, which is
// the value when the items are strings.
function ComboboxChip({
  className,
  children,
  value,
  showRemove = true,
  ...props
}: Omit<
  React.ComponentProps<typeof ComboboxPrimitive.ComboboxChip<unknown>>,
  "children" | "value"
> & {
  children?: React.ReactNode
  value?: unknown
  showRemove?: boolean
}) {
  return (
    <ComboboxPrimitive.ComboboxChip<unknown>
      value={value ?? children}
      className={cn(
        "cn-combobox-chip has-disabled:pointer-events-none has-disabled:cursor-not-allowed has-disabled:opacity-50 has-data-[slot=button]:pr-0",
        className
      )}
      {...props}
    >
      {children}
      {showRemove && (
        <ComboboxPrimitive.ComboboxChipRemove
          render={<Button variant="ghost" size="icon-xs" />}
          className="cn-combobox-chip-remove"
          aria-label="Remove"
        >
          <IconPlaceholder
            lucide="XIcon"
            tabler="IconX"
            hugeicons="Cancel01Icon"
            phosphor="XIcon"
            remixicon="RiCloseLine"
            className="cn-combobox-chip-indicator-icon pointer-events-none"
          />
        </ComboboxPrimitive.ComboboxChipRemove>
      )}
    </ComboboxPrimitive.ComboboxChip>
  )
}

function ComboboxChipsInput({
  className,
  ...props
}: React.ComponentProps<typeof ComboboxPrimitive.ComboboxInput>) {
  useRegisterInputOutside()

  return (
    <ComboboxPrimitive.ComboboxInput
      className={cn(
        "cn-combobox-chip-input min-w-16 flex-1 outline-none",
        className
      )}
      {...props}
    />
  )
}

function useComboboxAnchor() {
  return React.useRef<HTMLDivElement | null>(null)
}

export {
  Combobox,
  ComboboxInput,
  ComboboxContent,
  ComboboxList,
  ComboboxItem,
  ComboboxGroup,
  ComboboxLabel,
  ComboboxCollection,
  ComboboxEmpty,
  ComboboxSeparator,
  ComboboxChips,
  ComboboxChip,
  ComboboxChipsInput,
  ComboboxTrigger,
  ComboboxValue,
  useComboboxAnchor,
}
