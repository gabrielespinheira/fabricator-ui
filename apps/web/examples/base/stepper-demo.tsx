"use client"

import * as React from "react"

import { Button } from "@/styles/base-fabricator/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/styles/base-fabricator/ui/card"
import {
  Field,
  FieldGroup,
  FieldLabel,
} from "@/styles/base-fabricator/ui/field"
import { Input } from "@/styles/base-fabricator/ui/input"
import {
  Stepper,
  StepperContent,
  StepperDescription,
  StepperIndicator,
  StepperItem,
  StepperTitle,
  StepperTrigger,
} from "@/styles/base-fabricator/ui/stepper"

const STEPS = [
  { title: "Account", description: "Your name and email" },
  { title: "Workspace", description: "Name and address" },
  { title: "Invite", description: "Bring your team" },
  { title: "Review", description: "Create the workspace" },
]

function StepPanel({ step }: { step: number }) {
  if (step === 1) {
    return (
      <FieldGroup>
        <Field>
          <FieldLabel htmlFor="stepper-demo-name">Name</FieldLabel>
          <Input id="stepper-demo-name" defaultValue="Gabriel" />
        </Field>
        <Field>
          <FieldLabel htmlFor="stepper-demo-email">Email</FieldLabel>
          <Input
            id="stepper-demo-email"
            type="email"
            defaultValue="gabriel@example.com"
          />
        </Field>
      </FieldGroup>
    )
  }
  if (step === 2) {
    return (
      <FieldGroup>
        <Field>
          <FieldLabel htmlFor="stepper-demo-workspace">
            Workspace name
          </FieldLabel>
          <Input id="stepper-demo-workspace" defaultValue="Acme Inc" />
        </Field>
        <Field>
          <FieldLabel htmlFor="stepper-demo-url">Address</FieldLabel>
          <Input id="stepper-demo-url" defaultValue="acme.fabricator.dev" />
        </Field>
      </FieldGroup>
    )
  }
  if (step === 3) {
    return (
      <Field>
        <FieldLabel htmlFor="stepper-demo-invite">Emails</FieldLabel>
        <Input
          id="stepper-demo-invite"
          placeholder="maya@example.com, leo@example.com"
        />
      </Field>
    )
  }
  return (
    <dl className="grid grid-cols-[auto_1fr] gap-x-(--density-gap-24) gap-y-(--density-gap-8) type-sm">
      <dt className="text-muted-foreground">Owner</dt>
      <dd>Gabriel</dd>
      <dt className="text-muted-foreground">Workspace</dt>
      <dd>Acme Inc</dd>
      <dt className="text-muted-foreground">Address</dt>
      <dd>acme.fabricator.dev</dd>
    </dl>
  )
}

export function StepperDemo() {
  const [step, setStep] = React.useState(2)
  // Steps already visited stay reachable; the ones ahead open in order.
  const [furthest, setFurthest] = React.useState(2)
  const isDone = step > STEPS.length
  const current = STEPS[Math.min(step, STEPS.length) - 1]

  function goTo(next: number) {
    setStep(next)
    setFurthest((value) => Math.max(value, next))
  }

  return (
    <div className="flex w-full max-w-2xl flex-col gap-(--density-gap-24)">
      <Stepper value={step} onValueChange={goTo} aria-label="Workspace setup">
        {STEPS.map((item, index) => (
          <StepperItem key={item.title} step={index + 1}>
            <StepperTrigger disabled={index + 1 > furthest || isDone}>
              <StepperIndicator />
              <StepperContent>
                <StepperTitle>{item.title}</StepperTitle>
                <StepperDescription>{item.description}</StepperDescription>
              </StepperContent>
            </StepperTrigger>
          </StepperItem>
        ))}
      </Stepper>
      <Card>
        <CardHeader>
          <CardTitle>{isDone ? "Acme Inc is ready" : current.title}</CardTitle>
          <CardDescription>
            {isDone
              ? "Your workspace is set up. Invites are on their way."
              : `Step ${step} of ${STEPS.length}`}
          </CardDescription>
        </CardHeader>
        {isDone ? null : (
          <CardContent>
            <StepPanel step={step} />
          </CardContent>
        )}
        <CardFooter className="justify-end gap-(--density-gap-8)">
          {isDone ? (
            <Button
              variant="outline"
              onClick={() => {
                setStep(1)
                setFurthest(1)
              }}
            >
              Start over
            </Button>
          ) : (
            <>
              <Button
                variant="outline"
                disabled={step === 1}
                onClick={() => goTo(step - 1)}
              >
                Back
              </Button>
              <Button onClick={() => goTo(step + 1)}>
                {step === STEPS.length ? "Create workspace" : "Next"}
              </Button>
            </>
          )}
        </CardFooter>
      </Card>
    </div>
  )
}
