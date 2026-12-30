import { describe, expect, test } from "bun:test"

import { type DataTableOperator, getOperators } from "./data-table-model"
import {
  addFilter,
  changeFilterProperty,
  changeOperator,
  changeSort,
  countFilters,
  createFilter,
  duplicateFilter,
  getActiveFilters,
  getFilterDepth,
  getFilterOperators,
  getPropertyOperators,
  moveSort,
  NO_FILTERS,
  queryRecords,
  removeFilter,
  updateFilter,
  wrapFilter,
} from "./filter-builder-model"
import {
  comparePropertySort,
  getPropertyFilterKind,
  matchesPropertyFilters,
  type PropertyFilter,
  type PropertyFilterGroup,
} from "./property-model"
import { builtinPropertyTypes, type PropertyDefinition } from "./property-types"

// Noon in the middle of a month, so no time zone moves it to another day.
const NOW = new Date(2026, 11, 16, 12).getTime()

const property = (type: string, more = {}): PropertyDefinition => ({
  id: "p",
  name: "P",
  type,
  ...more,
})

const passes = (
  definition: PropertyDefinition,
  value: unknown,
  filter: Omit<PropertyFilter, "propertyId">
) =>
  matchesPropertyFilters(
    { match: "all", filters: [{ propertyId: "p", ...filter }] },
    new Map([["p", definition]]),
    () => value,
    undefined,
    NOW
  )

type Case = [
  filter: Omit<PropertyFilter, "propertyId">,
  yes: unknown[],
  no: unknown[],
]

/** Per kind: every operator, with values it lets in and values it doesn't. */
const TEXT: Case[] = [
  [
    { operator: "contains", value: "un" },
    ["Launch", "UNO"],
    ["Plan", null, ""],
  ],
  [{ operator: "notContains", value: "un" }, ["Plan", null], ["Launch"]],
  [{ operator: "is", value: "launch" }, ["Launch"], ["Launch day", null]],
  [{ operator: "isNot", value: "launch" }, ["Launch day", null], ["Launch"]],
  [{ operator: "startsWith", value: "la" }, ["Launch"], ["Plan", null]],
  [{ operator: "endsWith", value: "ch" }, ["Launch"], ["Chart", null]],
  [{ operator: "empty" }, [null, "", undefined], ["Launch"]],
  [{ operator: "notEmpty" }, ["Launch"], [null, ""]],
]
const NUMBER: Case[] = [
  [{ operator: "eq", value: 5 }, [5], [4, null]],
  [{ operator: "neq", value: 5 }, [4, null], [5]],
  [{ operator: "gt", value: 5 }, [6], [5, null]],
  [{ operator: "gte", value: 5 }, [5, 6], [4, null]],
  [{ operator: "lt", value: 5 }, [4, 0], [5, null]],
  [{ operator: "lte", value: 5 }, [5, 4], [6, null]],
  [{ operator: "between", value: 2, to: 5 }, [2, 5], [1, 6, null]],
  [{ operator: "between", value: 2 }, [2, 100], [1]],
  [{ operator: "empty" }, [null], [0]],
  [{ operator: "notEmpty" }, [0], [null]],
]
const DATE: Case[] = [
  [
    { operator: "within", preset: "today" },
    ["2026-12-16", "2026-12-16T23:30"],
    ["2026-12-15", null],
  ],
  [{ operator: "within", preset: "yesterday" }, ["2026-12-15"], ["2026-12-16"]],
  [
    { operator: "within", preset: "nextWeek" },
    ["2026-12-16", "2026-12-22"],
    ["2026-12-23"],
  ],
  [{ operator: "within", preset: "pastWeek" }, ["2026-12-10"], ["2026-12-09"]],
  [
    { operator: "on", day: "2026-12-29" },
    ["2026-12-29", "2026-12-29T08:00"],
    ["2026-12-30", null],
  ],
  [
    { operator: "before", day: "2026-12-29" },
    ["2026-12-28"],
    ["2026-12-29", null],
  ],
  [
    { operator: "after", day: "2026-12-29" },
    ["2026-12-30"],
    ["2026-12-29T23:00", null],
  ],
  [
    { operator: "onOrBefore", day: "2026-12-29" },
    ["2026-12-29T23:00"],
    ["2026-12-30"],
  ],
  [
    { operator: "onOrAfter", day: "2026-12-29" },
    ["2026-12-29"],
    ["2026-12-28"],
  ],
  [
    { operator: "between", day: "2026-12-10", toDay: "2026-12-12" },
    ["2026-12-10", "2026-12-12T20:00"],
    ["2026-12-13", null],
  ],
  [{ operator: "empty" }, [null], ["2026-12-29"]],
  [{ operator: "notEmpty" }, ["2026-12-29"], [null]],
]
const OPTION: Case[] = [
  [{ operator: "anyOf", value: ["a", "b"] }, ["a", "b", ["b"]], ["c", null]],
  [{ operator: "noneOf", value: ["a"] }, ["b", null], ["a", ["a", "b"]]],
  [{ operator: "empty" }, [null, []], ["a"]],
  [{ operator: "notEmpty" }, ["a"], [null, []]],
]
const MULTI: Case[] = [
  [
    { operator: "hasAny", value: ["a", "b"] },
    [["a"], ["b", "c"]],
    [["c"], null],
  ],
  [{ operator: "hasAll", value: ["a", "b"] }, [["a", "b", "c"]], [["a"], null]],
  [{ operator: "hasNone", value: ["a"] }, [["b"], null], [["a", "b"]]],
  [{ operator: "empty" }, [[], null], [["a"]]],
  [{ operator: "notEmpty" }, [["a"]], [[], null]],
]
const BOOLEAN: Case[] = [
  [{ operator: "checked" }, [true], [false, null]],
  [{ operator: "unchecked" }, [false, null], [true]],
]
const CASES = {
  text: TEXT,
  number: NUMBER,
  date: DATE,
  option: OPTION,
  multi: MULTI,
  boolean: BOOLEAN,
}

/** A value of each kind as a type stores it, where that isn't the value itself. */
const STORED: Record<string, (value: unknown) => unknown> = {
  progress: (value) =>
    typeof value === "number" ? { done: value, total: 100 } : value,
  files: (value) =>
    Array.isArray(value)
      ? value.map((name) => ({ id: name, name, url: `/${name}` }))
      : value === null || value === undefined || value === ""
        ? null
        : [{ id: "f", name: value, url: `/${String(value)}` }],
}

describe("every type and operator", () => {
  for (const { type } of builtinPropertyTypes.values()) {
    const definition = property(type)
    const kind = getPropertyFilterKind(definition)
    test(`${type} filters as ${kind}`, () => {
      const store = STORED[type] ?? ((value: unknown) => value)
      const failed = CASES[kind].flatMap(([filter, yes, no]) => [
        ...yes
          .filter((value) => !passes(definition, store(value), filter))
          .map((value) => ({ filter, value, expected: true })),
        ...no
          .filter((value) => passes(definition, store(value), filter))
          .map((value) => ({ filter, value, expected: false })),
      ])
      expect(failed).toEqual([])
    })
  }

  test("each kind's cases cover all of its operators", () => {
    for (const [kind, cases] of Object.entries(CASES)) {
      const covered = new Set<DataTableOperator>(
        cases.map(([{ operator }]) => operator)
      )
      const offered = getOperators(kind as keyof typeof CASES)
      expect(
        offered.map(({ value }) => value).filter((value) => !covered.has(value))
      ).toEqual([])
    }
  })

  test("a range counts from its first day", () => {
    const range = { start: "2026-12-10", end: "2026-12-20" }
    expect(
      passes(property("date"), range, { operator: "on", day: "2026-12-10" })
    ).toBe(true)
  })
})

const title = property("text", { id: "title", name: "Title" })
const points = property("number", { id: "points", name: "Points" })
const due = property("date", { id: "due", name: "Due" })
const properties = new Map(
  [title, points, due].map((entry) => [entry.id, entry])
)
const record: Record<string, unknown> = { title: "Launch", points: 3 }
const matches = (group: PropertyFilterGroup) =>
  matchesPropertyFilters(group, properties, (id) => record[id])

const isLaunch: PropertyFilter = {
  propertyId: "title",
  operator: "is",
  value: "Launch",
}
const isPlan: PropertyFilter = {
  propertyId: "title",
  operator: "is",
  value: "Plan",
}
const isBig: PropertyFilter = { propertyId: "points", operator: "gt", value: 5 }

describe("groups", () => {
  test("all of them, or any", () => {
    expect(matches({ match: "all", filters: [isLaunch, isBig] })).toBe(false)
    expect(matches({ match: "any", filters: [isLaunch, isBig] })).toBe(true)
  })

  test("a group inside another", () => {
    const inner: PropertyFilterGroup = {
      match: "any",
      filters: [isPlan, isLaunch],
    }
    expect(matches({ match: "all", filters: [inner] })).toBe(true)
    expect(matches({ match: "all", filters: [inner, isBig] })).toBe(false)
  })

  test("an unfinished condition says nothing, in either kind of group", () => {
    const unfinished = createFilter(points)
    expect(matches({ match: "all", filters: [isLaunch, unfinished] })).toBe(
      true
    )
    // With `any` it would let every record in.
    expect(matches({ match: "any", filters: [isPlan, unfinished] })).toBe(false)
    expect(
      matches({
        match: "any",
        filters: [isPlan, { match: "all", filters: [unfinished] }],
      })
    ).toBe(false)
    expect(matches({ match: "any", filters: [unfinished] })).toBe(true)
  })

  test("neither does one on a property that is gone", () => {
    const gone: PropertyFilter = {
      propertyId: "gone",
      operator: "is",
      value: "x",
    }
    expect(matches({ match: "any", filters: [isPlan, gone] })).toBe(false)
    expect(
      getActiveFilters(
        {
          match: "any",
          filters: [isPlan, gone, { match: "all", filters: [] }],
        },
        properties
      )
    ).toEqual({
      match: "any",
      filters: [isPlan],
    })
  })
})

describe("building", () => {
  const group: PropertyFilterGroup = {
    match: "all",
    filters: [isLaunch, { match: "any", filters: [isPlan, isBig] }],
  }

  test("adds at the end of any group", () => {
    const added = createFilter(due)
    expect(added).toEqual({ propertyId: "due", operator: "within" })
    expect(addFilter(group, [], added).filters).toHaveLength(3)
    expect(addFilter(group, [1], added).filters[1]).toEqual({
      match: "any",
      filters: [isPlan, isBig, added],
    })
  })

  test("changes one and leaves the rest as they are", () => {
    const next = updateFilter(group, [1, 0], () => isLaunch)
    expect(next.filters[0]).toBe(isLaunch)
    expect(next.filters[1]).toEqual({
      match: "any",
      filters: [isLaunch, isBig],
    })
  })

  test("removing the last of a group removes the group", () => {
    const once = removeFilter(group, [1, 0])
    expect(once.filters[1]).toEqual({ match: "any", filters: [isBig] })
    expect(removeFilter(once, [1, 0])).toEqual({
      match: "all",
      filters: [isLaunch],
    })
  })

  test("copies one in place, and wraps one with the other rule", () => {
    expect(duplicateFilter(group, [1, 1]).filters[1]).toEqual({
      match: "any",
      filters: [isPlan, isBig, isBig],
    })
    expect(duplicateFilter(group, [0]).filters).toHaveLength(3)
    expect(wrapFilter(group, [0]).filters[0]).toEqual({
      match: "any",
      filters: [isLaunch],
    })
  })

  test("counts conditions and depth", () => {
    expect(countFilters(group)).toBe(3)
    expect(countFilters(NO_FILTERS)).toBe(0)
    expect(getFilterDepth(isLaunch)).toBe(0)
    expect(getFilterDepth(group)).toBe(2)
  })
})

describe("changing a condition", () => {
  test("keeps the value the next operator still compares with", () => {
    const between: PropertyFilter = {
      propertyId: "points",
      operator: "between",
      value: 2,
      to: 5,
    }
    expect(changeOperator(between, "gt")).toEqual({
      propertyId: "points",
      operator: "gt",
      value: 2,
    })
    expect(changeOperator(between, "empty")).toEqual({
      propertyId: "points",
      operator: "empty",
    })
    expect(
      changeOperator(
        { propertyId: "due", operator: "on", day: "2026-12-29", value: 1 },
        "within"
      )
    ).toEqual({
      propertyId: "due",
      operator: "within",
    })
  })

  test("another property keeps it only when they compare alike", () => {
    const estimate = property("number", { id: "estimate" })
    expect(changeFilterProperty(isBig, points, estimate)).toEqual({
      ...isBig,
      propertyId: "estimate",
    })
    expect(changeFilterProperty(isBig, points, title)).toEqual({
      propertyId: "title",
      operator: "contains",
    })
    const status = property("status", { id: "status", options: [] })
    const stage = property("select", { id: "stage", options: [] })
    expect(
      changeFilterProperty(
        { propertyId: "status", operator: "anyOf", value: ["a"] },
        status,
        stage
      )
    ).toEqual({ propertyId: "stage", operator: "anyOf" })
  })

  test("an app offers fewer operators, never none", () => {
    expect(
      getFilterOperators("text", ["is", "gt"]).map(({ value }) => value)
    ).toEqual(["is"])
    expect(
      getFilterOperators("text", ["empty", "is"]).map(({ value }) => value)
    ).toEqual(["empty", "is"])
    expect(getFilterOperators("boolean", ["is"])).toHaveLength(2)
  })
})

describe("sorting", () => {
  test("by a property once", () => {
    const sort = [
      { propertyId: "points", direction: "asc" as const },
      { propertyId: "title", direction: "desc" as const },
    ]
    expect(changeSort(sort, 0, { propertyId: "title" })).toEqual([
      { propertyId: "title", direction: "asc" },
    ])
    expect(changeSort(sort, 1, { direction: "asc" })[1]?.direction).toBe("asc")
  })

  test("every type keeps empty values last both ways", () => {
    for (const { type } of builtinPropertyTypes.values()) {
      const definition = property(type)
      const filled = STORED[type]?.(5) ?? 5
      for (const direction of ["asc", "desc"] as const)
        expect({
          type,
          order: Math.sign(
            comparePropertySort(definition, null, filled, direction)
          ),
        }).toEqual({ type, order: 1 })
    }
  })
})

describe("queryRecords", () => {
  const properties = [
    { id: "p", name: "P", type: "number" },
    { id: "name", name: "Name", type: "text" },
  ]
  const records = [
    { p: 2, name: "b" },
    { p: null, name: "a" },
    { p: 2, name: "a" },
    { p: 9, name: "c" },
  ]
  const query = (options: {
    filter?: PropertyFilterGroup
    sort?: { propertyId: string; direction: "asc" | "desc" }[]
  }) =>
    queryRecords(records, {
      properties,
      getValue: (record, id) => (id === "p" ? record.p : record.name),
      ...options,
    }).map(({ p, name }) => `${p}${name}`)

  test("keeps every record, in order, without a filter or a sort", () => {
    expect(query({})).toEqual(["2b", "nulla", "2a", "9c"])
  })

  test("sorts by the next property only where the first ones are equal", () => {
    expect(
      query({
        sort: [
          { propertyId: "p", direction: "desc" },
          { propertyId: "gone", direction: "asc" },
          { propertyId: "name", direction: "asc" },
        ],
      })
    ).toEqual(["9c", "2a", "2b", "nulla"])
  })

  test("filters before it sorts", () => {
    expect(
      query({
        filter: {
          match: "all",
          filters: [{ propertyId: "p", operator: "lt", value: 5 }],
        },
        sort: [{ propertyId: "name", direction: "asc" }],
      })
    ).toEqual(["2a", "2b"])
  })
})

test("a property with nothing to pick from only asks whether it has a value", () => {
  const values = (definition: PropertyDefinition) =>
    getPropertyOperators(definition).map(({ value }) => value)
  expect(values(property("files"))).toEqual(["empty", "notEmpty"])
  expect(values(property("select", { options: [] }))).toContain("anyOf")
  expect(
    getPropertyOperators(property("text"), undefined, { text: ["is"] })
  ).toEqual([{ value: "is", label: "Is" }])
})

test("a condition starts with the first one an app offers", () => {
  expect(createFilter(property("date"), undefined, () => ["before"])).toEqual({
    propertyId: "p",
    operator: "before",
  })
})

test("a sort moves to another place", () => {
  const sort = ["a", "b", "c"].map((propertyId) => ({
    propertyId,
    direction: "asc" as const,
  }))
  const order = (from: number, to: number) =>
    moveSort(sort, from, to).map(({ propertyId }) => propertyId)
  expect(order(0, 2)).toEqual(["b", "c", "a"])
  expect(order(2, 0)).toEqual(["c", "a", "b"])
  expect(order(5, 0)).toEqual(["a", "b", "c"])
})
