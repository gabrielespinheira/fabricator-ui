import {
  Stepper,
  StepperContent,
  StepperDescription,
  StepperIndicator,
  StepperItem,
  StepperTitle,
} from "@/styles/base-fabricator/ui/stepper"

const STEPS = ["Upload", "Map columns", "Check rows", "Import"]

export function StepperBars() {
  return (
    <div className="flex w-full max-w-2xl flex-col gap-(--density-gap-40)">
      <Stepper value={2} track aria-label="Import">
        {STEPS.map((title, index) => (
          <StepperItem key={title} step={index + 1}>
            <StepperIndicator />
            <StepperContent>
              <StepperTitle>{title}</StepperTitle>
            </StepperContent>
          </StepperItem>
        ))}
      </Stepper>
      <Stepper value={3} track aria-label="Import, by step">
        {STEPS.map((title, index) => (
          <StepperItem key={title} step={index + 1}>
            <StepperContent>
              <StepperDescription>Step {index + 1}</StepperDescription>
              <StepperTitle>{title}</StepperTitle>
            </StepperContent>
          </StepperItem>
        ))}
      </Stepper>
      <Stepper value={3} track aria-label="Import progress">
        {[1, 2, 3, 4, 5, 6].map((step) => (
          <StepperItem key={step} step={step}>
            <span className="sr-only">Step {step}</span>
          </StepperItem>
        ))}
      </Stepper>
    </div>
  )
}
