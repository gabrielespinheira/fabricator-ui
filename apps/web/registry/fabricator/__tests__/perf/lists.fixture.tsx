import * as React from "react"

import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from "@/registry/bases/__base__/ui/combobox"
import {
  MultiSelect,
  MultiSelectContent,
  MultiSelectEmpty,
  MultiSelectInput,
  MultiSelectItem,
  MultiSelectList,
  MultiSelectTrigger,
  MultiSelectValue,
} from "@/registry/bases/__base__/ui/multi-select"

import { mountFixture } from "./mount"

const WORDS = ["north", "harbor", "copper", "meadow", "signal", "atlas"]

// 5,000 options with names that share prefixes, as customers or SKUs do.
const ITEMS = Array.from(
  { length: 5000 },
  (_, index) =>
    `${WORDS[index % WORDS.length]} ${WORDS[(index * 7) % WORDS.length]} ${index}`
)

function LongCombobox() {
  return (
    <Combobox items={ITEMS}>
      <ComboboxInput placeholder="Search 5,000 items" />
      <ComboboxContent>
        <ComboboxEmpty>No items found.</ComboboxEmpty>
        <ComboboxList>
          {(item: string) => (
            <ComboboxItem key={item} value={item}>
              {item}
            </ComboboxItem>
          )}
        </ComboboxList>
      </ComboboxContent>
    </Combobox>
  )
}

function LongMultiSelect() {
  return (
    <MultiSelect items={ITEMS}>
      <MultiSelectTrigger className="max-w-sm">
        <MultiSelectValue />
        <MultiSelectInput aria-label="Items" placeholder="Search 5,000 items" />
      </MultiSelectTrigger>
      <MultiSelectContent>
        <MultiSelectEmpty>No items found.</MultiSelectEmpty>
        <MultiSelectList>
          {(item: string) => (
            <MultiSelectItem key={item} value={item}>
              {item}
            </MultiSelectItem>
          )}
        </MultiSelectList>
      </MultiSelectContent>
    </MultiSelect>
  )
}

mountFixture({ combobox: LongCombobox, "multi-select": LongMultiSelect })
