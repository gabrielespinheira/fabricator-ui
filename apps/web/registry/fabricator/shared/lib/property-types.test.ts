import { describe, expect, it } from "vitest"

import {
  createPropertyTypes,
  definePropertyType,
  formatSetting,
  getCreatableTypes,
  getPropertySettings,
  getPropertySwatches,
  getPropertyType,
  getPropertyTypeName,
  groupPropertyTypes,
  matchRangeTimes,
  type PropertyDefinition,
  readNumberSetting,
  readSetting,
  readSwitchSetting,
  resolveProperty,
  writeSetting,
} from "./property-types"

const budget: PropertyDefinition = {
  id: "budget",
  name: "Budget",
  type: "number",
}

const fieldOf = (property: PropertyDefinition, id: string) => {
  const field = getPropertyType(property.type).settings?.find(
    (entry) => entry.id === id
  )
  if (!field) throw new Error(`No setting ${id}`)
  return field
}

describe("property settings", () => {
  it("reads a type's default until one is set", () => {
    expect(readSetting(budget, "numberFormat")).toBe("comma")
    expect(
      readSetting(
        { ...budget, settings: { numberFormat: "percent" } },
        "numberFormat"
      )
    ).toBe("percent")
    expect(readNumberSetting({ ...budget, type: "rating" }, "steps")).toBe(5)
    expect(
      readSwitchSetting({ ...budget, type: "relation" }, "isMultiple")
    ).toBe(true)
    expect(readSetting(budget, "nothing")).toBeUndefined()
  })

  it("keeps only what differs from the default", () => {
    const format = fieldOf(budget, "numberFormat")
    const changed = writeSetting(budget, format, "currency")
    expect(changed.settings).toEqual({ numberFormat: "currency" })
    expect(writeSetting(changed, format, "comma").settings).toBeUndefined()
    expect(
      writeSetting(
        { ...budget, settings: { unit: "h" } },
        fieldOf(budget, "unit"),
        ""
      ).settings
    ).toBeUndefined()
  })

  it("leaves out settings that have no effect", () => {
    const ids = (property: PropertyDefinition) =>
      getPropertySettings(property).map(({ id }) => id)
    expect(ids(budget)).not.toContain("currency")
    const money = { ...budget, settings: { numberFormat: "currency" } }
    expect(ids(money)).toContain("currency")
    expect(ids(money)).not.toContain("unit")
    expect(ids({ ...budget, type: "date" })).not.toContain("hourCycle")
  })

  it("offers default colors, or the property's own", () => {
    const color: PropertyDefinition = { id: "c", name: "C", type: "color" }
    expect(getPropertySwatches(color)).toContainEqual({
      color: "#e5484d",
      label: "Red",
    })
    expect(
      getPropertySwatches({
        ...color,
        options: [
          { value: "#123456", label: "Brand" },
          { value: "#654321", label: "Old", isArchived: true },
        ],
      })
    ).toEqual([{ color: "#123456", label: "Brand" }])
  })

  it("says what a setting is", () => {
    expect(formatSetting(fieldOf(budget, "numberFormat"), "comma")).toBe(
      "Number"
    )
    expect(formatSetting(fieldOf(budget, "maximum"), undefined)).toBe("Any")
    expect(formatSetting(fieldOf(budget, "maximum"), 40)).toBe("40")
  })
})

describe("property types", () => {
  const point = definePropertyType({
    type: "story-points",
    name: "Story points",
    filterAs: "number",
    settings: [
      {
        id: "scale",
        label: "Scale",
        kind: "choice",
        choices: [],
        defaultValue: "fibonacci",
      },
    ],
  })

  it("adds an app's types after the built-in ones", () => {
    const types = createPropertyTypes([point])
    expect(getPropertyTypeName("story-points", types)).toBe("Story points")
    expect(getCreatableTypes(types).at(-1)).toBe(point)
    expect(
      readSetting({ ...budget, type: "story-points" }, "scale", types)
    ).toBe("fibonacci")
    expect(groupPropertyTypes(getCreatableTypes(types)).at(-1)).toMatchObject({
      name: "Custom",
      items: [point],
    })
  })

  it("lets an app replace part of a built-in type", () => {
    const types = createPropertyTypes([{ type: "select", name: "Choice" }])
    expect(types.get("select")).toMatchObject({
      name: "Choice",
      hasOptions: true,
    })
  })

  it("offers only the types people can fill in", () => {
    const offered = getCreatableTypes().map(({ type }) => type)
    expect(offered).toContain("files")
    for (const type of ["title", "key", "formula", "created-time"])
      expect(offered).not.toContain(type)
  })

  it("reads an unknown type as its own name", () => {
    expect(getPropertyType("mystery")).toEqual({
      type: "mystery",
      name: "mystery",
    })
  })

  it("reads a formula as the type of its result", () => {
    expect(
      resolveProperty({
        ...budget,
        type: "formula",
        settings: { result: "date" },
      })
    ).toMatchObject({ type: "date", isReadOnly: true })
    expect(resolveProperty({ ...budget, type: "formula" }).type).toBe("text")
  })
})

describe("new built-in types", () => {
  it("offers switch, money, time and date and time", () => {
    const creatable = getCreatableTypes().map(({ type }) => type)
    for (const type of ["switch", "money", "time", "date-time"])
      expect(creatable).toContain(type)
  })

  it("groups dates and times together", () => {
    const groups = groupPropertyTypes(getCreatableTypes())
    const time = groups.find(({ id }) => id === "time")
    expect(time?.name).toBe("Date and time")
    expect(time?.items.map(({ type }) => type)).toEqual([
      "date",
      "date-time",
      "time",
      "duration",
    ])
  })

  it("chooses a money property's currency in its settings", () => {
    const money: PropertyDefinition = { id: "m", name: "Value", type: "money" }
    expect(readSetting(money, "currency")).toBe("USD")
    expect(getPropertySettings(money).map(({ id }) => id)).toEqual(
      expect.arrayContaining(["currency", "currencyDisplay", "negative"])
    )
  })

  it("picks a phone property's default country", () => {
    const phone: PropertyDefinition = { id: "p", name: "Phone", type: "phone" }
    expect(readSetting(phone, "defaultCountry")).toBe("US")
    expect(readSetting(phone, "display")).toBe("international")
  })
})

describe("range times", () => {
  const due: PropertyDefinition = { id: "due", name: "Due", type: "date" }
  const match = (value: unknown, previous: unknown = null) =>
    matchRangeTimes(value, due, previous)
  const range = (start: string, end: string) => ({ start, end })
  const days = range("2026-12-29", "2026-12-31")

  it("gives the other end the time one end got", () => {
    expect(match(range("2026-12-29T09:30", "2026-12-31"), days)).toEqual(
      range("2026-12-29T09:30", "2026-12-31T09:30")
    )
    expect(match(range("2026-12-29", "2026-12-31T18:00"), days)).toEqual(
      range("2026-12-29T18:00", "2026-12-31T18:00")
    )
  })

  it("keeps an hour between them on one day, inside the day", () => {
    const day = range("2026-12-29", "2026-12-29")
    expect(match(range("2026-12-29T09:30", "2026-12-29"), day)).toEqual(
      range("2026-12-29T09:30", "2026-12-29T10:30")
    )
    expect(match(range("2026-12-29T23:15", "2026-12-29"), day)).toEqual(
      range("2026-12-29T23:15", "2026-12-29T23:59")
    )
    expect(match(range("2026-12-29", "2026-12-29T00:20"), day)).toEqual(
      range("2026-12-29T00:00", "2026-12-29T00:20")
    )
  })

  it("takes both times away with one", () => {
    const timed = range("2026-12-29T09:00", "2026-12-31T18:00")
    expect(match(range("2026-12-29", "2026-12-31T18:00"), timed)).toEqual(days)
    expect(match(range("2026-12-29T09:00", "2026-12-31"), timed)).toEqual(days)
  })

  it("mends a range saved with one time, and leaves the rest alone", () => {
    const mixed = range("2026-12-29T09:00", "2026-12-31")
    expect(match(mixed, mixed)).toEqual(
      range("2026-12-29T09:00", "2026-12-31T09:00")
    )
    expect(match(days)).toBe(days)
    expect(match("2026-12-29T09:00")).toBe("2026-12-29T09:00")
    expect(match(null)).toBeNull()
  })

  it("is the date type's own, for an app to replace", () => {
    expect(getPropertyType("date").normalize).toBe(matchRangeTimes)
    const types = createPropertyTypes([
      definePropertyType({
        type: "date",
        name: "Date",
        normalize: (value) => value,
      }),
    ])
    expect(getPropertyType("date", types).normalize).not.toBe(matchRangeTimes)
    expect(getPropertyType("date", types).settings?.length).toBeGreaterThan(0)
  })
})
