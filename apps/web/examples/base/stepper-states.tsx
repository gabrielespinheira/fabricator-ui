import {
  Stepper,
  StepperContent,
  StepperDescription,
  StepperIndicator,
  StepperItem,
  StepperTitle,
} from "@/styles/base-fabricator/ui/stepper"

export function StepperStates() {
  return (
    <Stepper value={3} aria-label="Checkout" className="max-w-2xl">
      <StepperItem step={1}>
        <StepperIndicator />
        <StepperContent>
          <StepperTitle>Shipping address</StepperTitle>
          <StepperDescription>12 Rua Augusta, Lisbon</StepperDescription>
        </StepperContent>
      </StepperItem>
      <StepperItem step={2} invalid>
        <StepperIndicator />
        <StepperContent>
          <StepperTitle>Payment</StepperTitle>
          <StepperDescription>Card declined</StepperDescription>
        </StepperContent>
      </StepperItem>
      <StepperItem step={3}>
        <StepperIndicator />
        <StepperContent>
          <StepperTitle>Gift wrapping and a personal message</StepperTitle>
          <StepperDescription>Optional</StepperDescription>
        </StepperContent>
      </StepperItem>
      <StepperItem step={4} disabled>
        <StepperIndicator />
        <StepperContent>
          <StepperTitle>Review</StepperTitle>
          <StepperDescription>After payment</StepperDescription>
        </StepperContent>
      </StepperItem>
    </Stepper>
  )
}
