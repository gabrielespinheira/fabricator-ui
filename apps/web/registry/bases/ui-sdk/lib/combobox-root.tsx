"use client"

// Base UI's Combobox root on UI SDK (contract 1), for Combobox and Multi
// Select: `items` are the items themselves or groups of them, the value is
// the picked item (or items), and a function child gets each item back. The
// conversion is lib/combobox-dialect.
import * as React from "react"
import * as ComboboxPrimitive from "@ui-sdk/react/combobox"

import {
  fromListEntry,
  toItemLabel,
  toItemValue,
  toListData,
  type ItemGroup,
} from "@/registry/bases/ui-sdk/lib/combobox-dialect"

// Typed as a method so a callback written for one item type fits, as Base
// UI's `any` lets it.
type ItemRender = {
  render(item: unknown, index: number): React.ReactNode
}["render"]
type ValueRender = { render(value: unknown): React.ReactNode }["render"]

type ComboboxRootProps = React.ComponentProps<
  typeof ComboboxPrimitive.Combobox<unknown, boolean>
>
type ComboboxValueChangeDetails = Parameters<
  NonNullable<ComboboxRootProps["onValueChange"]>
>[1]
type ComboboxInputValueChangeDetails = Parameters<
  NonNullable<ComboboxRootProps["onQueryChange"]>
>[1]
type ValueChangeReport = {
  report(value: unknown, details: ComboboxValueChangeDetails): void
}["report"]

type ComboboxSelection<
  Value,
  Multiple extends boolean | undefined,
> = Multiple extends true ? Value[] : Value | null

type ComboboxProps<Value, Multiple extends boolean | undefined = false> = Omit<
  ComboboxRootProps,
  | "items"
  | "emptyItems"
  | "filter"
  | "multiple"
  | "value"
  | "defaultValue"
  | "onValueChange"
  | "query"
  | "defaultQuery"
  | "onQueryChange"
  | "itemToValue"
  | "itemToLabel"
  | "isItemEqualToValue"
> & {
  items?: readonly Value[] | readonly ItemGroup<Value>[]
  multiple?: Multiple
  value?: ComboboxSelection<Value, Multiple>
  defaultValue?: ComboboxSelection<Value, Multiple>
  onValueChange?: (
    value: ComboboxSelection<Value, Multiple>,
    details: ComboboxValueChangeDetails
  ) => void
  inputValue?: string
  defaultInputValue?: string
  onInputValueChange?: (
    inputValue: string,
    details: ComboboxInputValueChangeDetails
  ) => void
  itemToStringLabel?: (item: Value) => string
  itemToStringValue?: (item: Value) => string
  isItemEqualToValue?: (item: Value, value: Value) => boolean
}

function ComboboxRoot<Value, Multiple extends boolean | undefined = false>({
  items,
  multiple,
  value,
  defaultValue,
  onValueChange,
  inputValue,
  defaultInputValue,
  onInputValueChange,
  itemToStringLabel,
  itemToStringValue,
  ...props
}: ComboboxProps<Value, Multiple>) {
  const listData = React.useMemo(
    () =>
      items &&
      toListData(items, (item) => toItemLabel(item, itemToStringLabel)),
    [items, itemToStringLabel]
  )
  const reportValue: ValueChangeReport | undefined = onValueChange
  const [trigger, setTrigger] = React.useState<HTMLElement | null>(null)
  const [hasInputOutside, setHasInputOutside] = React.useState(false)
  const anchors = React.useMemo<ComboboxAnchors>(
    () => ({ trigger, setTrigger, hasInputOutside, setHasInputOutside }),
    [trigger, hasInputOutside]
  )

  return (
    <ComboboxAnchorsContext value={anchors}>
      <ComboboxPrimitive.Combobox<Value, boolean>
        items={listData}
        multiple={multiple}
        value={value}
        defaultValue={defaultValue}
        onValueChange={(next, details) => reportValue?.(next, details)}
        query={inputValue}
        defaultQuery={defaultInputValue}
        onQueryChange={onInputValueChange}
        itemToLabel={(item) => toItemLabel(item, itemToStringLabel)}
        itemToValue={(item) => toItemValue(item, itemToStringValue)}
        {...props}
      />
    </ComboboxAnchorsContext>
  )
}

type ListEntries = Parameters<
  Extract<
    React.ComponentProps<typeof ComboboxPrimitive.ComboboxList>["children"],
    (...args: never[]) => unknown
  >
>[0]["items"]

/** Renders UI SDK's filtered list through a Base UI function child. */
function renderListEntries(entries: ListEntries, children: ItemRender) {
  return entries.map((entry, index) => {
    const item = fromListEntry(entry)
    return item === undefined ? null : children(item, index)
  })
}

// Base UI anchors the popup to the input, or to the trigger when the input
// sits inside the popup. UI SDK anchors to the input either way, so a trigger
// and an input outside the popup register here, and the content anchors to
// the trigger when no input is outside.
type ComboboxAnchors = {
  trigger: HTMLElement | null
  setTrigger: React.Dispatch<React.SetStateAction<HTMLElement | null>>
  hasInputOutside: boolean
  setHasInputOutside: React.Dispatch<React.SetStateAction<boolean>>
}
const ComboboxAnchorsContext = React.createContext<ComboboxAnchors>({
  trigger: null,
  setTrigger: () => {},
  hasInputOutside: false,
  setHasInputOutside: () => {},
})

// A group takes its items, and a collection inside it renders them through a
// function. UI SDK hides the ones the input doesn't match.
const ComboboxGroupItemsContext = React.createContext<readonly unknown[]>([])

export {
  ComboboxGroupItemsContext,
  ComboboxRoot,
  ComboboxAnchorsContext,
  renderListEntries,
  type ComboboxProps,
  type ItemRender,
  type ValueRender,
}
