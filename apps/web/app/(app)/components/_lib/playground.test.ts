import { describe, expect, it } from "vitest"

import {
  formatAttributes,
  formatElement,
  formatExample,
  formatNumberValue,
  getDefaultValues,
  getPropRows,
  roundToStep,
  type NumberControl,
  type PlaygroundControl,
} from "./playground"

const size: NumberControl = {
  type: "number",
  name: "duration",
  label: "Duration",
  description: "How long to hold, in milliseconds.",
  min: 200,
  max: 3000,
  step: 100,
  defaultValue: 1000,
}

const CONTROLS: PlaygroundControl[] = [
  {
    type: "select",
    name: "variant",
    label: "Variant",
    description: "The look.",
    options: ["default", "outline"],
    defaultValue: "default",
  },
  {
    type: "boolean",
    name: "disabled",
    label: "Disabled",
    description: "Turns it off.",
    defaultValue: false,
  },
  {
    type: "boolean",
    name: "animated",
    label: "Animated",
    description: "Moves.",
    defaultValue: true,
  },
  size,
  {
    type: "text",
    name: "placeholder",
    label: "Placeholder",
    description: "The hint.",
    defaultValue: "Email",
  },
]

describe("getDefaultValues", () => {
  it("starts every control at its default", () => {
    expect(getDefaultValues(CONTROLS)).toEqual({
      variant: "default",
      disabled: false,
      animated: true,
      duration: 1000,
      placeholder: "Email",
    })
  })
})

describe("formatAttributes", () => {
  it("writes nothing while every value is its default", () => {
    expect(formatAttributes(CONTROLS, getDefaultValues(CONTROLS))).toEqual([])
  })

  it("writes changed values in the controls' order", () => {
    expect(
      formatAttributes(CONTROLS, {
        ...getDefaultValues(CONTROLS),
        duration: 1500,
        disabled: true,
        variant: "outline",
        animated: false,
        placeholder: "Name",
      })
    ).toEqual([
      'variant="outline"',
      "disabled",
      "animated={false}",
      "duration={1500}",
      'placeholder="Name"',
    ])
  })

  it("writes a control marked always written at its default", () => {
    const [variant] = CONTROLS
    if (!variant) throw new Error("No variant control")
    expect(
      formatAttributes([{ ...variant, isAlwaysWritten: true }], {
        variant: "default",
      })
    ).toEqual(['variant="default"'])
  })
})

describe("formatElement", () => {
  it("closes an element without children on itself", () => {
    expect(formatElement("Switch", ["disabled"])).toBe("<Switch disabled />")
  })

  it("keeps short children on the tag's line", () => {
    expect(formatElement("Button", ['variant="outline"'], "Save")).toBe(
      '<Button variant="outline">Save</Button>'
    )
  })

  it("indents multi-line children", () => {
    expect(
      formatElement("Alert", [], "<AlertTitle>Hi</AlertTitle>\nBody")
    ).toBe("<Alert>\n  <AlertTitle>Hi</AlertTitle>\n  Body\n</Alert>")
  })

  it("puts each attribute on its own line once the tag is too long", () => {
    const attributes = [
      'variant="destructive"',
      'size="lg"',
      "duration={2500}",
      'aria-label="Delete the project"',
    ]
    expect(formatElement("HoldButton", attributes, "Delete")).toBe(
      [
        "<HoldButton",
        '  variant="destructive"',
        '  size="lg"',
        "  duration={2500}",
        '  aria-label="Delete the project"',
        ">",
        "  Delete",
        "</HoldButton>",
      ].join("\n")
    )
  })
})

describe("formatExample", () => {
  it("writes one exported function with its imports", () => {
    expect(
      formatExample({
        imports: { "@/components/ui/badge": ["Badge"] },
        name: "BadgeExample",
        body: "<Badge>New</Badge>",
      })
    ).toBe(
      'import { Badge } from "@/components/ui/badge"\n\nexport function BadgeExample() {\n  return <Badge>New</Badge>\n}\n'
    )
  })

  it("wraps a multi-line body and adds hooks and the client directive", () => {
    expect(
      formatExample({
        imports: { react: ["useState"] },
        name: "Example",
        body: "<div>\n  <span />\n</div>",
        hooks: ["const [value, setValue] = useState(0)"],
        isClient: true,
      })
    ).toBe(
      [
        '"use client"',
        "",
        'import { useState } from "react"',
        "",
        "export function Example() {",
        "  const [value, setValue] = useState(0)",
        "",
        "  return (",
        "    <div>",
        "      <span />",
        "    </div>",
        "  )",
        "}",
        "",
      ].join("\n")
    )
  })
})

describe("getPropRows", () => {
  it("describes each control as a prop", () => {
    expect(getPropRows(CONTROLS)).toEqual([
      {
        name: "variant",
        type: '"default" | "outline"',
        defaultValue: '"default"',
        description: "The look.",
      },
      {
        name: "disabled",
        type: "boolean",
        defaultValue: "false",
        description: "Turns it off.",
      },
      {
        name: "animated",
        type: "boolean",
        defaultValue: "true",
        description: "Moves.",
      },
      {
        name: "duration",
        type: "number",
        defaultValue: "1000",
        description: "How long to hold, in milliseconds.",
      },
      {
        name: "placeholder",
        type: "string",
        defaultValue: '"Email"',
        description: "The hint.",
      },
    ])
  })
})

describe("formatNumberValue", () => {
  it("shows the step's decimals and the unit", () => {
    expect(formatNumberValue({ ...size, step: 0.5, unit: "s" }, 2)).toBe("2.0s")
    expect(formatNumberValue({ ...size, unit: "ms" }, 1200)).toBe("1200ms")
  })
})

describe("roundToStep", () => {
  it("snaps to the step and drops float noise", () => {
    const tenths: NumberControl = { ...size, step: 0.1 }
    expect(roundToStep(tenths, 12.399999999)).toBe(12.4)
    expect(roundToStep(tenths, -0.30000000004)).toBe(-0.3)
    expect(roundToStep(size, 1249)).toBe(1200)
  })
})
