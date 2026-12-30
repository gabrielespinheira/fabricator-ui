import * as React from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"

import {
  definePropertyType,
  type PropertyChangeEvent,
  type PropertyDefinition,
  PropertyList,
  type PropertyListController,
  PropertyListMessages,
  PropertyListMore,
  PropertyListRoot,
  PropertyListRow,
  PropertyListRows,
  PropertyListValue,
  PropertyTypesProvider,
  usePropertyList,
  type UsePropertyListOptions,
} from "@/registry/bases/base/ui/properties"

const properties: PropertyDefinition[] = [
  { id: "title", name: "Title", type: "text", isSystem: true },
  {
    id: "stage",
    name: "Stage",
    type: "status",
    options: [
      { value: "todo", label: "To do", color: "gray", group: "todo" },
      { value: "done", label: "Done", color: "#c026d3", group: "complete" },
    ],
  },
  { id: "notes", name: "Notes", type: "text", visibility: "hide-empty" },
]
const values: Record<string, unknown> = { title: "Launch", stage: "done" }
const options: UsePropertyListOptions = {
  properties,
  getValue: (id) => values[id],
  onValueChange: () => {},
  onPropertiesChange: () => {},
  createId: () => "new",
}

const draw = (element: React.ReactElement) =>
  renderToStaticMarkup(element).replace(/_R_\w*_|«\w+»|:[rR]\w*:/g, "id")

describe("our own list", () => {
  // The docs print these as where to start: whatever they need, an app has.
  it("is the parts an app can place", () => {
    const line = draw(<PropertyList {...options} />)
    expect(line).toContain("Launch")
    expect(
      draw(
        <PropertyListRoot {...options}>
          <PropertyListRows>
            {(property) => <PropertyListRow property={property} />}
          </PropertyListRows>
          <PropertyListMore />
          <PropertyListMessages />
        </PropertyListRoot>
      )
    ).toBe(line)
  })

  it("has a root that draws no piece by itself", () => {
    const html = draw(<PropertyListRoot {...options} />)
    expect(html).not.toContain("<button")
    expect(html).not.toContain("Launch")
  })
})

/** What the app is told when `act` uses the list. */
function changesOf(
  act: (list: PropertyListController) => void,
  own: Partial<UsePropertyListOptions> = {}
) {
  const onPropertiesChange =
    vi.fn<(next: PropertyDefinition[], change: PropertyChangeEvent) => void>()
  let list: PropertyListController | undefined
  function Reader() {
    list = usePropertyList({ ...options, ...own, onPropertiesChange })
    return null
  }
  renderToStaticMarkup(<Reader />)
  if (list) act(list)
  return onPropertiesChange.mock.calls.map(([next, change]) => ({
    reason: change.reason,
    names: next.map(({ name }) => name).join(),
    property: change.property,
  }))
}
const [title, stage] = properties as [PropertyDefinition, PropertyDefinition]
const budget: PropertyDefinition = {
  id: "budget",
  name: "Budget",
  type: "money",
}

// One for each default the docs list that a browser isn't needed for; the
// others are in properties.browser.mjs.
describe("every default can be changed", () => {
  it("a new property goes last, or where the app says", () => {
    expect(
      changesOf((list) => list.runCommand("add", { next: budget }))[0]?.names
    ).toBe("Title,Stage,Notes,Budget")
    expect(
      changesOf((list) =>
        list.runCommand("add", { next: budget, toIndex: 1 })
      )[0]?.names
    ).toBe("Title,Budget,Stage,Notes")
  })

  it("a copy says so in its name, in any words, or is the app's own", () => {
    const copy = (own?: Partial<UsePropertyListOptions>) =>
      changesOf(
        (list) => list.runCommand("duplicate", { property: stage }),
        own
      )[0]
    expect(copy()?.names).toBe("Title,Stage,Stage copy,Notes")
    expect(
      copy({ labels: { copyOf: (name) => `Cópia de ${name}` } })?.names
    ).toBe("Title,Stage,Cópia de Stage,Notes")
    const own = { ...stage, id: "second", name: "Second stage" }
    expect(
      changesOf((list) =>
        list.runCommand("duplicate", { property: stage, next: own })
      )[0]?.property
    ).toEqual(own)
  })

  it("the app's own properties keep their name, unless a command says so", () => {
    const rename = (own?: Partial<UsePropertyListOptions>) =>
      changesOf(
        (list) =>
          list.runCommand("rename", {
            property: title,
            next: { ...title, name: "Name" },
          }),
        own
      )
    expect(rename()).toEqual([])
    expect(
      rename({ commands: { rename: { canRun: () => true } } })[0]?.names
    ).toBe("Name,Stage,Notes")
  })

  it("deleting without settings open needs no second answer", () => {
    expect(
      changesOf((list) => list.runCommand("delete", { property: stage }))[0]
        ?.names
    ).toBe("Title,Notes")
    // A dialog of the app's stands in the way of the list's own panel.
    const openPanel = vi.fn()
    expect(
      changesOf((list) =>
        list.runCommand("delete", { property: stage, openPanel })
      )
    ).toEqual([])
    expect(openPanel).toHaveBeenCalledWith("remove")
    expect(
      changesOf((list) =>
        list.runCommand("delete", {
          property: stage,
          openPanel,
          isConfirmed: true,
        })
      )
    ).toHaveLength(1)
  })

  it("a date near today has a name, in any words, or its own format", () => {
    const due: PropertyDefinition = { id: "due", name: "Due", type: "date" }
    const show = (
      settings?: PropertyDefinition["settings"],
      own?: Partial<UsePropertyListOptions>
    ) =>
      draw(
        <PropertyListRoot
          {...options}
          {...own}
          properties={[{ ...due, settings }]}
          getValue={() => "2026-12-29"}
        >
          <PropertyListRows />
        </PropertyListRoot>
      )
    expect(show({ dateFormat: "iso" })).toContain("2026-12-29")
    expect(show({ dateFormat: "long" }, { locale: "pt-BR" })).toContain(
      "dezembro"
    )
  })

  it("an option takes a palette colour or any CSS one", () => {
    expect(draw(<PropertyList {...options} />)).toContain("#c026d3")
  })

  it("empty and hidden properties wait behind a button, or never", () => {
    expect(draw(<PropertyList {...options} />)).not.toContain(">Notes<")
    expect(
      draw(
        <PropertyList
          {...options}
          properties={properties.map((property) => ({
            ...property,
            visibility: "show" as const,
          }))}
        />
      )
    ).toContain("Notes")
    const without = draw(
      <PropertyListRoot {...options}>
        <PropertyListRows />
      </PropertyListRoot>
    )
    expect(draw(<PropertyList {...options} />)).toContain("1 more property")
    expect(without).not.toContain("1 more property")
  })

  it("a type's value can be drawn by the app", () => {
    const stars = definePropertyType({
      type: "stars",
      name: "Stars",
      renderValue: ({ value }) => <b data-stars>{String(value)}</b>,
    })
    const html = draw(
      <PropertyTypesProvider types={[stars]}>
        <PropertyListRoot
          {...options}
          properties={[
            { id: "rate", name: "Rate", type: "stars", isReadOnly: true },
          ]}
          getValue={() => 4}
        >
          <PropertyListRows>
            {(property) => (
              <PropertyListRow property={property}>
                <PropertyListValue property={property} />
              </PropertyListRow>
            )}
          </PropertyListRows>
        </PropertyListRoot>
      </PropertyTypesProvider>
    )
    expect(html).toContain("data-stars")
  })
})
