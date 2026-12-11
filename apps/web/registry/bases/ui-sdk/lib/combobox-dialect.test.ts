import { describe, expect, it } from "vitest"

import {
  fromListEntry,
  isGroupedItems,
  toItemLabel,
  toItemValue,
  toListData,
} from "./combobox-dialect"

const apple = { value: "apple", label: "Apple" }
const pear = { value: "pear", label: "Pear" }

describe("toItemLabel", () => {
  it("reads an item's label, then its value, then the item", () => {
    expect(toItemLabel(apple)).toBe("Apple")
    expect(toItemLabel({ value: 7 })).toBe("7")
    expect(toItemLabel("Kiwi")).toBe("Kiwi")
    expect(toItemLabel({ id: 1 })).toBe('{"id":1}')
  })

  it("lets itemToStringLabel decide", () => {
    expect(toItemLabel(apple, (item) => item.value.toUpperCase())).toBe("APPLE")
  })
})

describe("toItemValue", () => {
  it("reads the value of a labelled item, or serializes the item", () => {
    expect(toItemValue(apple)).toBe("apple")
    expect(toItemValue({ value: { id: 2 }, label: "Two" })).toBe('{"id":2}')
    expect(toItemValue("Kiwi")).toBe("Kiwi")
    expect(toItemValue({ id: 1 })).toBe('{"id":1}')
  })

  it("lets itemToStringValue decide", () => {
    expect(toItemValue(apple, (item) => `fruit-${item.value}`)).toBe(
      "fruit-apple"
    )
  })
})

describe("isGroupedItems", () => {
  it("is true when the first entry carries an items array", () => {
    expect(isGroupedItems([{ value: "Fruit", items: [apple] }])).toBe(true)
    expect(isGroupedItems([apple, pear])).toBe(false)
    expect(isGroupedItems([])).toBe(false)
  })
})

describe("toListData", () => {
  it("wraps each item as UI SDK list data, keeping the item as its value", () => {
    expect(toListData([apple, "Kiwi"], (item) => toItemLabel(item))).toEqual([
      { value: apple, label: "Apple" },
      { value: "Kiwi", label: "Kiwi" },
    ])
  })

  it("turns Base UI groups into UI SDK groups that remember their source", () => {
    const group = { value: "Fruit", items: [apple, pear] }
    expect(toListData([group], (item) => toItemLabel(item))).toEqual([
      {
        type: "group",
        label: "Fruit",
        items: [
          { value: apple, label: "Apple" },
          { value: pear, label: "Pear" },
        ],
        source: group,
      },
    ])
  })
})

describe("fromListEntry", () => {
  it("returns the item behind a list entry", () => {
    expect(fromListEntry({ value: apple, label: "Apple" })).toBe(apple)
    expect(fromListEntry("Kiwi")).toBe("Kiwi")
  })

  it("rebuilds a filtered group in Base UI's shape", () => {
    const group = { value: "Fruit", hint: "Sweet", items: [apple, pear] }
    const [listGroup] = toListData([group], (item) => toItemLabel(item))
    if (
      !listGroup ||
      typeof listGroup === "string" ||
      !("type" in listGroup) ||
      listGroup.type !== "group"
    ) {
      throw new Error("Expected a group")
    }
    // UI SDK filters a group by spreading it with fewer items.
    const filtered = { ...listGroup, items: listGroup.items.slice(1) }
    expect(fromListEntry(filtered)).toEqual({
      value: "Fruit",
      hint: "Sweet",
      items: [pear],
    })
  })

  it("has nothing for a separator", () => {
    expect(fromListEntry({ type: "separator" })).toBeUndefined()
  })
})
