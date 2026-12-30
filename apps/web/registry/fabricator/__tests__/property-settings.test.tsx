import { renderToStaticMarkup } from "react-dom/server"
import { expect, it } from "vitest"

import type { PropertyDefinition } from "@/registry/bases/base/lib/property-types"
import { PropertySettings } from "@/registry/bases/base/ui/property-settings"

const assignee: PropertyDefinition = {
  id: "assignee",
  name: "Assignee",
  type: "person",
  options: [{ value: "maya", label: "Maya Chen" }],
}

function draw(property: PropertyDefinition) {
  return renderToStaticMarkup(
    <PropertySettings
      property={property}
      onChange={() => {}}
      onMoveUp={() => {}}
      onDuplicate={() => {}}
      onRemove={() => {}}
    />
  )
}

it("offers to duplicate and delete people's own properties", () => {
  const html = draw(assignee)
  expect(html).toContain("Duplicate")
  expect(html).toContain("Delete")
})

it("offers neither for the app's own, which still move", () => {
  const html = draw({ ...assignee, isSystem: true })
  expect(html).not.toContain("Duplicate")
  expect(html).not.toContain("Delete")
  expect(html).toContain("Move up")
})
