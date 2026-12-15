"use client"

import * as React from "react"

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
  {
    title: "Connect your repository",
    description: "Fabricator reads the main branch and watches for pushes.",
  },
  {
    title: "Choose a framework preset",
    description: "Next.js was detected. Build and output settings follow it.",
  },
  {
    title: "Add environment variables",
    description:
      "Keys stay encrypted and reach only the builds that need them.",
  },
  {
    title: "Deploy",
    description: "The first build takes about a minute.",
  },
]

export function StepperVertical() {
  const [step, setStep] = React.useState(3)
  return (
    <Stepper
      value={step}
      onValueChange={setStep}
      orientation="vertical"
      aria-label="Project setup"
      className="max-w-sm"
    >
      {STEPS.map((item, index) => (
        <StepperItem key={item.title} step={index + 1}>
          <StepperTrigger>
            <StepperIndicator />
            <StepperContent>
              <StepperTitle>{item.title}</StepperTitle>
              <StepperDescription>{item.description}</StepperDescription>
            </StepperContent>
          </StepperTrigger>
        </StepperItem>
      ))}
    </Stepper>
  )
}
