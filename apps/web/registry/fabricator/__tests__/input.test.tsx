import * as React from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"

import { Input } from "@/registry/bases/base/ui/input"
import { Field, FieldLabel } from "@/registry/fabricator/shared/ui/field"

vi.mock("@/app/(create)/components/icon-placeholder", () => ({
  IconPlaceholder: ({ lucide }: { lucide: string }) => (
    <svg data-icon-placeholder={lucide} />
  ),
}))

const render = (element: React.ReactElement) => renderToStaticMarkup(element)

const getInput = (markup: string) => markup.match(/<input[^>]*>/)?.[0] ?? ""

describe("Input text types", () => {
  it("stays the text field", () => {
    const input = getInput(render(<Input type="email" name="email" />))
    expect(input).toContain('type="email"')
    expect(input).toContain('data-slot="input"')
    expect(input).toContain("cn-input ")
  })
})

describe("Input type checkbox", () => {
  it("is a native checkbox drawn as the library's Checkbox", () => {
    const input = getInput(
      render(<Input type="checkbox" name="terms" value="yes" required />)
    )
    expect(input).toContain('type="checkbox"')
    expect(input).toContain('data-slot="checkbox"')
    expect(input).toContain('name="terms"')
    expect(input).toContain('value="yes"')
    expect(input).toContain("required")
    expect(input).toContain("cn-input-checkbox")
    expect(input).not.toContain("cn-input ")
  })

  it("starts checked from defaultChecked or checked", () => {
    expect(getInput(render(<Input type="checkbox" defaultChecked />))).toMatch(
      /checked=""/
    )
    expect(
      getInput(render(<Input type="checkbox" checked onChange={() => {}} />))
    ).toMatch(/checked=""/)
    expect(getInput(render(<Input type="checkbox" />))).not.toMatch(
      /checked=""/
    )
  })

  it("is named by a Field's label", () => {
    const markup = render(
      <Field orientation="horizontal">
        <Input type="checkbox" id="terms" />
        <FieldLabel htmlFor="terms">Accept the terms</FieldLabel>
      </Field>
    )
    expect(getInput(markup)).toContain('id="terms"')
    expect(markup).toMatch(/<label[^>]*for="terms"/)
  })

  it("is invalid with aria-invalid", () => {
    expect(getInput(render(<Input type="checkbox" aria-invalid />))).toContain(
      'aria-invalid="true"'
    )
  })
})

describe("Input type switch", () => {
  it("is a native checkbox with the switch role, drawn as Switch", () => {
    const input = getInput(
      render(<Input type="switch" name="alerts" defaultChecked />)
    )
    expect(input).toContain('type="checkbox"')
    expect(input).toContain('role="switch"')
    expect(input).toContain('data-slot="switch"')
    expect(input).toContain('name="alerts"')
    expect(input).toMatch(/checked=""/)
    expect(input).toContain("cn-input-switch")
  })
})

describe("Input type radio", () => {
  it("is a native radio drawn as a Radio Group item", () => {
    const markup = render(
      <>
        <Input type="radio" name="plan" value="pro" defaultChecked />
        <Input type="radio" name="plan" value="team" />
      </>
    )
    const radios = markup.match(/<input[^>]*>/g) ?? []
    expect(radios).toHaveLength(2)
    for (const radio of radios) {
      expect(radio).toContain('type="radio"')
      expect(radio).toContain('name="plan"')
      expect(radio).toContain('data-slot="radio-group-item"')
      expect(radio).toContain("cn-input-radio")
    }
    expect(radios[0]).toMatch(/checked=""/)
    expect(radios[1]).not.toMatch(/checked=""/)
  })
})

describe("Input addons", () => {
  it("draws no frame without addons", () => {
    const markup = render(<Input placeholder="Name" className="max-w-xs" />)
    expect(markup).not.toContain('data-slot="input-group"')
    expect(getInput(markup)).toContain("max-w-xs")
  })

  it("frames the input with an addon at each end, as an Input Group does", () => {
    const markup = render(
      <Input
        aria-label="Price"
        startAddon="$"
        endAddon={<svg data-icon="" />}
        className="max-w-xs"
      />
    )
    expect(markup).toMatch(/^<div[^>]*data-slot="input-group"[^>]*role="group"/)
    expect(markup.match(/^<div[^>]*>/)?.[0]).toContain("max-w-xs")
    const input = getInput(markup)
    expect(input).toContain('data-slot="input-group-control"')
    expect(input).toContain('aria-label="Price"')
    expect(input).toContain("cn-input-group-input")
    expect(markup).toMatch(
      /data-slot="input-group-addon"[^>]*data-align="inline-start"/
    )
    expect(markup).toMatch(
      /data-slot="input-group-addon"[^>]*data-align="inline-end"[^>]*><svg/
    )
  })

  it("puts the input before its addons, so focus reaches it first", () => {
    const markup = render(<Input startAddon="$" endAddon="USD" />)
    expect(markup.indexOf("<input")).toBeLessThan(
      markup.indexOf('data-slot="input-group-addon"')
    )
  })

  it("sets text addons as Input Group text, so they line up with the value", () => {
    const markup = render(<Input startAddon="https://" endAddon={12} />)
    expect(markup).toMatch(
      /data-slot="input-group-text"[^>]*>https:\/\/<\/span>/
    )
    expect(markup).toMatch(/data-slot="input-group-text"[^>]*>12<\/span>/)
  })

  it("leaves checkbox, radio and switch unframed", () => {
    const markup = render(<Input type="checkbox" startAddon="$" />)
    expect(markup).not.toContain('data-slot="input-group"')
    expect(getInput(markup)).toContain('data-slot="checkbox"')
  })
})

const tagOf = (markup: string, slot: string) =>
  markup.match(new RegExp(`<[^>]*data-slot="${slot}"[^>]*>`))?.[0] ?? ""

describe("Input type number", () => {
  it("keeps a native number draft empty and forwards browser constraints", () => {
    const markup = render(
      <Input
        type="number"
        data-native-number
        value={null}
        onChange={() => {}}
        min={0}
        step="any"
      />
    )
    expect(markup.match(/<input /g)).toHaveLength(1)
    const input = getInput(markup)
    for (const attr of ['type="number"', 'value=""', 'min="0"', 'step="any"'])
      expect(input).toContain(attr)
    expect(markup).not.toContain("input-increment")
  })

  it("is a spinbutton field with minus and plus at the ends", () => {
    const markup = render(
      <Input type="number" aria-label="Quantity" defaultValue={2} min={0} />
    )
    expect(tagOf(markup, "input-group")).toContain('data-type="number"')
    const input = getInput(markup)
    expect(input).toContain('data-slot="input-group-control"')
    expect(input).toContain('aria-label="Quantity"')
    expect(input).toContain('aria-roledescription="Number field"')
    expect(input).toContain('value="2"')
    expect(markup).toContain('data-icon-placeholder="MinusIcon"')
    expect(markup).toContain('data-icon-placeholder="PlusIcon"')
    expect(tagOf(markup, "input-decrement")).toContain('aria-label="Decrease"')
    expect(tagOf(markup, "input-increment")).toContain('aria-label="Increase"')
  })

  it("centres the value between steppers at both ends", () => {
    const input = getInput(render(<Input type="number" />))
    expect(input).toContain('data-steppers="both"')
    expect(input).toContain("cn-input-number")
  })

  it("puts both steppers at the end", () => {
    const markup = render(<Input type="number" steppers="end" />)
    for (const stepper of ["decrement", "increment"]) {
      expect(
        markup.match(
          new RegExp(`<div[^>]*data-stepper="${stepper}"[^>]*>`)
        )?.[0]
      ).toContain('data-align="inline-end"')
    }
  })

  it("stacks up and down chevrons at the end", () => {
    const markup = render(<Input type="number" steppers="stacked" />)
    expect(tagOf(markup, "input-group")).toContain('data-steppers="stacked"')
    expect(markup).toContain('data-icon-placeholder="ChevronUpIcon"')
    expect(markup).toContain('data-icon-placeholder="ChevronDownIcon"')
    expect(markup).not.toContain('data-icon-placeholder="MinusIcon"')
  })

  it("draws no steppers when asked", () => {
    const markup = render(<Input type="number" steppers="none" />)
    expect(markup).not.toContain('data-slot="input-decrement"')
    expect(markup).not.toContain('data-slot="input-increment"')
  })

  it("names the steppers after what they change", () => {
    const markup = render(
      <Input
        type="number"
        decrementLabel="Fewer seats"
        incrementLabel="More seats"
      />
    )
    expect(tagOf(markup, "input-decrement")).toContain(
      'aria-label="Fewer seats"'
    )
    expect(tagOf(markup, "input-increment")).toContain(
      'aria-label="More seats"'
    )
  })

  it("keeps the steppers outside its addons", () => {
    const markup = render(
      <Input type="number" steppers="end" startAddon="$" endAddon="USD" />
    )
    expect(markup.indexOf(">USD<")).toBeLessThan(
      markup.indexOf('data-slot="input-decrement"')
    )
  })

  it("reads a string value as a number, so form code moves across", () => {
    expect(
      getInput(render(<Input type="number" defaultValue="3" />))
    ).toContain('value="3"')
    expect(
      getInput(
        render(<Input type="number" value="" onValueChange={() => {}} />)
      )
    ).toContain('value=""')
  })

  it("formats the value for the locale", () => {
    const input = getInput(
      render(
        <Input
          type="number"
          locale="en-US"
          defaultValue={1200}
          format={{ style: "currency", currency: "EUR" }}
        />
      )
    )
    expect(input).toContain('value="€1,200.00"')
  })

  it("makes the start addon a label to drag with scrub", () => {
    const markup = render(<Input type="number" startAddon="W" scrub />)
    expect(tagOf(markup, "input-scrub-area")).toContain(
      'data-direction="horizontal"'
    )
    expect(markup).toMatch(/data-slot="input-scrub-area"[^>]*>[\s\S]*W/)
  })

  it("is named by a Field's label", () => {
    const markup = render(
      <Field>
        <FieldLabel htmlFor="seats">Seats</FieldLabel>
        <Input type="number" id="seats" />
      </Field>
    )
    expect(getInput(markup)).toContain('id="seats"')
  })
})
