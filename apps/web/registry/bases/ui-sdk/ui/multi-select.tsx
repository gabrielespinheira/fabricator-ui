"use client"

// Multi Select: pick several options from a searchable list. The field holds
// a chip per option and the search; picking keeps the list open. Built on
// UI SDK's Combobox in `multiple` mode, which owns filtering, the keyboard
// (arrows, Enter, Backspace on an empty search, Left Arrow into the chips),
// clearing the search on a pick, and ARIA. Chips pop in, wipe out and glide
// into place (hooks/use-chip-presence); one highlight glides between options
// (lib/fluid-hover).
import * as React from "react"
import {
  ComboboxChip as ComboboxChipPrimitive,
  ComboboxChipRemove as ComboboxChipRemovePrimitive,
  ComboboxChips as ComboboxChipsPrimitive,
  ComboboxContent as ComboboxContentPrimitive,
  ComboboxEmpty as ComboboxEmptyPrimitive,
  ComboboxGroup as ComboboxGroupPrimitive,
  ComboboxGroupLabel as ComboboxGroupLabelPrimitive,
  ComboboxInput as ComboboxInputPrimitive,
  ComboboxItem as ComboboxItemPrimitive,
  ComboboxList as ComboboxListPrimitive,
  ComboboxSeparator as ComboboxSeparatorPrimitive,
  ComboboxTrigger as ComboboxTriggerPrimitive,
  ComboboxValue as ComboboxValuePrimitive,
} from "@ui-sdk/react/combobox"
import { cn } from "cn"

import { useChipPresence } from "@/registry/bases/ui-sdk/hooks/use-chip-presence"
import {
  ComboboxGroupItemsContext,
  ComboboxRoot,
  renderListEntries,
  type ComboboxProps,
  type ItemRender,
  type ValueRender,
} from "@/registry/bases/ui-sdk/lib/combobox-root"
import {
  FluidHoverHighlight,
  useFluidHover,
  useMergedRef,
} from "@/registry/bases/ui-sdk/lib/fluid-hover"
import {
  getMultiSelectItemKey,
  getMultiSelectItemLabel,
} from "@/registry/bases/ui-sdk/lib/multi-select-model"
import { useDensity } from "@/registry/bases/ui-sdk/ui/density"
import { IconPlaceholder } from "@/app/(create)/components/icon-placeholder"

// Base UI's API (contract 1), through lib/combobox-root: the items
// themselves, the picked items as the value, and function children that get
// each item.
function MultiSelect<Value>({
  autoHighlight = true,
  ...props
}: Omit<ComboboxProps<Value, true>, "multiple">) {
  return (
    <ComboboxRoot<Value, true>
      multiple
      autoHighlight={autoHighlight}
      {...props}
    />
  )
}

function MultiSelectTrigger({
  className,
  children,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="multi-select-trigger"
      className={cn(
        "cn-multi-select-trigger flex w-full items-center",
        className
      )}
      {...props}
    >
      <ComboboxChipsPrimitive className="cn-multi-select-chips relative flex min-w-0 flex-1 flex-wrap items-center">
        {children}
      </ComboboxChipsPrimitive>
      <ComboboxTriggerPrimitive
        aria-label="Show options"
        className="cn-multi-select-icon pointer-events-none flex shrink-0 items-center"
      >
        <IconPlaceholder
          lucide="ChevronsUpDownIcon"
          tabler="IconSelector"
          hugeicons="UnfoldMoreIcon"
          phosphor="CaretUpDownIcon"
          remixicon="RiArrowUpDownLine"
          className="pointer-events-none"
        />
      </ComboboxTriggerPrimitive>
    </div>
  )
}

type MultiSelectValueProps<Item> = Omit<
  React.ComponentProps<"div">,
  "children"
> & {
  /** What a chip shows for an item; its label by default. */
  children?: (item: Item) => React.ReactNode
}

function MultiSelectChipList({
  items,
  children,
  className,
  ...props
}: Omit<React.ComponentProps<"div">, "children"> & {
  items: readonly unknown[]
  children?: ValueRender
}) {
  const { chips, ref, getChipProps } = useChipPresence(
    items,
    getMultiSelectItemKey
  )

  return (
    <div
      ref={ref}
      data-slot="multi-select-value"
      className={cn("contents", className)}
      {...props}
    >
      {chips.map((chip) => {
        const { key, item, isExiting } = chip
        const label = getMultiSelectItemLabel(item)
        const content = children ? children(item) : label
        if (isExiting) {
          return (
            <div
              key={key}
              data-slot="multi-select-chip"
              aria-hidden
              className="cn-multi-select-chip pointer-events-none flex shrink-0 items-center"
              {...getChipProps(chip)}
            >
              <span className="cn-multi-select-chip-label truncate">
                {content}
              </span>
              <span className="cn-multi-select-chip-remove flex items-center justify-center">
                <IconPlaceholder
                  lucide="XIcon"
                  tabler="IconX"
                  hugeicons="Cancel01Icon"
                  phosphor="XIcon"
                  remixicon="RiCloseLine"
                  className="pointer-events-none"
                />
              </span>
            </div>
          )
        }
        return (
          <ComboboxChipPrimitive<unknown>
            key={key}
            value={item}
            aria-label={label}
            className="cn-multi-select-chip flex shrink-0 items-center outline-none has-disabled:pointer-events-none has-disabled:opacity-50"
            {...getChipProps(chip)}
          >
            <span className="cn-multi-select-chip-label truncate">
              {content}
            </span>
            <ComboboxChipRemovePrimitive
              aria-label={`Remove ${label}`}
              className="cn-multi-select-chip-remove flex cursor-pointer items-center justify-center outline-none"
            >
              <IconPlaceholder
                lucide="XIcon"
                tabler="IconX"
                hugeicons="Cancel01Icon"
                phosphor="XIcon"
                remixicon="RiCloseLine"
                className="pointer-events-none"
              />
            </ComboboxChipRemovePrimitive>
          </ComboboxChipPrimitive>
        )
      })}
    </div>
  )
}

function MultiSelectValue<Item = unknown>({
  children,
  ...props
}: MultiSelectValueProps<Item>) {
  // UI SDK reports the value as unknown; the chips get the items picked.
  const renderChip: ValueRender | undefined = children
  return (
    <ComboboxValuePrimitive>
      {(state) => (
        <MultiSelectChipList
          items={Array.isArray(state.value) ? state.value : []}
          {...props}
        >
          {renderChip}
        </MultiSelectChipList>
      )}
    </ComboboxValuePrimitive>
  )
}

function MultiSelectInput({
  className,
  placeholder,
  ...props
}: React.ComponentProps<typeof ComboboxInputPrimitive>) {
  return (
    <ComboboxValuePrimitive>
      {(state) => (
        <ComboboxInputPrimitive
          // Once something is picked, the chips say what the field is for.
          placeholder={state.labels.length > 0 ? undefined : placeholder}
          className={cn(
            "cn-multi-select-input min-w-16 flex-1 bg-transparent outline-none",
            className
          )}
          {...props}
        />
      )}
    </ComboboxValuePrimitive>
  )
}

function MultiSelectContent({
  className,
  side = "bottom",
  sideOffset = 6,
  align = "start",
  alignOffset = 0,
  ...props
}: React.ComponentProps<typeof ComboboxContentPrimitive>) {
  const density = useDensity()

  return (
    <ComboboxContentPrimitive
      side={side}
      sideOffset={sideOffset}
      align={align}
      alignOffset={alignOffset}
      data-density={density}
      className={cn(
        "cn-multi-select-content cn-menu-target cn-menu-translucent group/multi-select-content relative max-h-(--available-height) w-(--anchor-width) max-w-(--available-width) origin-(--transform-origin)",
        className
      )}
      {...props}
    />
  )
}

function MultiSelectList({
  className,
  children,
  ref,
  ...props
}: Omit<React.ComponentProps<typeof ComboboxListPrimitive>, "children"> & {
  children?: React.ReactNode | ItemRender
}) {
  const fluid = useFluidHover<HTMLDivElement>({
    items: '[role="option"]',
    highlighted: "[data-highlighted]",
  })
  const mergedRef = useMergedRef(fluid.attach, ref)

  return (
    <ComboboxListPrimitive
      className={cn(
        "cn-multi-select-list group/multi-select-list relative isolate overflow-y-auto overscroll-contain",
        className
      )}
      ref={mergedRef}
      {...fluid.props}
      {...props}
    >
      {(state) => (
        <>
          <FluidHoverHighlight
            hover={fluid.hover}
            className="cn-multi-select-highlight"
          />
          {typeof children === "function"
            ? renderListEntries(state.items, children)
            : children}
        </>
      )}
    </ComboboxListPrimitive>
  )
}

function MultiSelectItem({
  className,
  children,
  ...props
}: Omit<
  React.ComponentProps<typeof ComboboxItemPrimitive<unknown>>,
  "children"
> & {
  children?: React.ReactNode
}) {
  return (
    <ComboboxItemPrimitive<unknown>
      className={cn(
        "cn-multi-select-item group/multi-select-item relative flex w-full items-center outline-hidden select-none data-disabled:pointer-events-none data-disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0",
        className
      )}
      {...props}
    >
      {children}
      {/* Mounted while unpicked, so the check can scale in and out. */}
      <span
        data-slot="multi-select-item-indicator"
        aria-hidden
        className="cn-multi-select-item-indicator pointer-events-none absolute flex items-center justify-center"
      >
        <IconPlaceholder
          lucide="CheckIcon"
          tabler="IconCheck"
          hugeicons="Tick02Icon"
          phosphor="CheckIcon"
          remixicon="RiCheckLine"
          className="pointer-events-none"
        />
      </span>
    </ComboboxItemPrimitive>
  )
}

function MultiSelectGroup({
  className,
  items = [],
  ...props
}: React.ComponentProps<typeof ComboboxGroupPrimitive> & {
  items?: readonly unknown[]
}) {
  return (
    <ComboboxGroupItemsContext value={items}>
      <ComboboxGroupPrimitive
        className={cn("cn-multi-select-group", className)}
        {...props}
      />
    </ComboboxGroupItemsContext>
  )
}

function MultiSelectLabel({
  className,
  ...props
}: React.ComponentProps<typeof ComboboxGroupLabelPrimitive>) {
  return (
    <ComboboxGroupLabelPrimitive
      className={cn("cn-multi-select-label", className)}
      {...props}
    />
  )
}

function MultiSelectCollection({ children }: { children: ItemRender }) {
  const items = React.use(ComboboxGroupItemsContext)
  return items.map((item, index) => children(item, index))
}

function MultiSelectEmpty({
  className,
  ...props
}: React.ComponentProps<typeof ComboboxEmptyPrimitive>) {
  return (
    <ComboboxEmptyPrimitive
      className={cn("cn-multi-select-empty", className)}
      {...props}
    />
  )
}

function MultiSelectSeparator({
  className,
  ...props
}: React.ComponentProps<typeof ComboboxSeparatorPrimitive>) {
  return (
    <ComboboxSeparatorPrimitive
      className={cn("cn-multi-select-separator", className)}
      {...props}
    />
  )
}

export {
  MultiSelect,
  MultiSelectTrigger,
  MultiSelectValue,
  MultiSelectInput,
  MultiSelectContent,
  MultiSelectList,
  MultiSelectItem,
  MultiSelectGroup,
  MultiSelectLabel,
  MultiSelectCollection,
  MultiSelectEmpty,
  MultiSelectSeparator,
}
