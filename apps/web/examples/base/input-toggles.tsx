"use client"

import * as React from "react"

import { Button } from "@/styles/base-fabricator/ui/button"
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from "@/styles/base-fabricator/ui/field"
import { Input } from "@/styles/base-fabricator/ui/input"

const plans = [
  { value: "starter", label: "Starter" },
  { value: "pro", label: "Pro" },
  { value: "team", label: "Team" },
]

export function InputToggles() {
  const [submitted, setSubmitted] = React.useState<string | null>(null)

  return (
    <form
      className="flex w-full max-w-xs flex-col gap-(--density-gap-24)"
      onSubmit={(event) => {
        event.preventDefault()
        const data = new FormData(event.currentTarget)
        setSubmitted(
          [...data.entries()]
            .map(
              ([name, value]) =>
                `${name}=${typeof value === "string" ? value : value.name}`
            )
            .join(", ")
        )
      }}
      onReset={() => setSubmitted(null)}
    >
      <FieldGroup>
        <Field orientation="horizontal">
          <Input type="switch" id="input-toggles-alerts" name="alerts" />
          <FieldLabel htmlFor="input-toggles-alerts">Push alerts</FieldLabel>
        </Field>
        <Field orientation="horizontal">
          <Input
            type="checkbox"
            id="input-toggles-digest"
            name="digest"
            defaultChecked
          />
          <FieldContent>
            <FieldLabel htmlFor="input-toggles-digest">
              Weekly digest
            </FieldLabel>
            <FieldDescription>
              A summary of your workspace every Monday.
            </FieldDescription>
          </FieldContent>
        </Field>
        <FieldSet>
          <FieldLegend variant="label">Plan</FieldLegend>
          <div className="flex flex-col gap-(--density-gap-12)">
            {plans.map((plan) => (
              <Field key={plan.value} orientation="horizontal">
                <Input
                  type="radio"
                  id={`input-toggles-plan-${plan.value}`}
                  name="plan"
                  value={plan.value}
                  required
                  defaultChecked={plan.value === "pro"}
                />
                <FieldLabel
                  htmlFor={`input-toggles-plan-${plan.value}`}
                  className="font-normal"
                >
                  {plan.label}
                </FieldLabel>
              </Field>
            ))}
          </div>
        </FieldSet>
        <Field orientation="horizontal">
          <Input
            type="checkbox"
            id="input-toggles-terms"
            name="terms"
            required
          />
          <FieldLabel htmlFor="input-toggles-terms">
            I agree to the terms
          </FieldLabel>
        </Field>
      </FieldGroup>
      <div className="flex gap-(--density-gap-8)">
        <Button type="submit">Save</Button>
        <Button type="reset" variant="outline">
          Reset
        </Button>
      </div>
      <output
        data-testid="input-toggles-output"
        className="type-xs text-muted-foreground"
      >
        {submitted ? `Sent: ${submitted}` : null}
      </output>
    </form>
  )
}
