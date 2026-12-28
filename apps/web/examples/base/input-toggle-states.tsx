"use client"

import * as React from "react"

import { Field, FieldLabel } from "@/styles/base-fabricator/ui/field"
import { Input } from "@/styles/base-fabricator/ui/input"

const states = [
  { name: "off", label: "Off" },
  { name: "on", label: "On", props: { defaultChecked: true } },
  { name: "invalid", label: "Invalid", props: { "aria-invalid": true } },
  { name: "disabled", label: "Disabled", props: { disabled: true } },
] as const

export function InputToggleStates() {
  const [items, setItems] = React.useState([true, false])
  const allChecked = items.every(Boolean)
  const someChecked = items.some(Boolean)

  return (
    <div className="grid w-full max-w-md gap-(--density-gap-24) sm:grid-cols-2">
      {(["checkbox", "radio", "switch"] as const).map((type) => (
        <div key={type} className="flex flex-col gap-(--density-gap-12)">
          {states.map((state) => (
            <Field key={state.name} orientation="horizontal">
              <Input
                type={type}
                id={`input-state-${type}-${state.name}`}
                name={`input-state-${type}-${state.name}`}
                {...("props" in state ? state.props : {})}
              />
              <FieldLabel
                htmlFor={`input-state-${type}-${state.name}`}
                className="font-normal capitalize"
              >
                {type} {state.label.toLowerCase()}
              </FieldLabel>
            </Field>
          ))}
        </div>
      ))}
      <div className="flex flex-col gap-(--density-gap-12)">
        <Field orientation="horizontal">
          <Input
            type="checkbox"
            id="input-state-all"
            checked={allChecked}
            indeterminate={someChecked && !allChecked}
            onCheckedChange={(checked) => setItems(items.map(() => checked))}
          />
          <FieldLabel htmlFor="input-state-all">All files</FieldLabel>
        </Field>
        {items.map((checked, index) => (
          <Field key={index} orientation="horizontal" className="ps-6">
            <Input
              type="checkbox"
              id={`input-state-file-${index}`}
              checked={checked}
              onCheckedChange={(next) =>
                setItems(items.map((item, at) => (at === index ? next : item)))
              }
            />
            <FieldLabel
              htmlFor={`input-state-file-${index}`}
              className="font-normal"
            >
              {index === 0 ? "brand-guide.pdf" : "roadmap.md"}
            </FieldLabel>
          </Field>
        ))}
      </div>
    </div>
  )
}
