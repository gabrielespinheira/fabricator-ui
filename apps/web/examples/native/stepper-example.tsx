import * as React from "react"
import { Example, ExampleWrapper } from "@/examples/native/example"
import { View } from "react-native"

import { Button } from "@/registry/native/ui/button"
import {
  Stepper,
  StepperContent,
  StepperDescription,
  StepperIndicator,
  StepperItem,
  StepperSeparator,
  StepperTitle,
} from "@/registry/native/ui/stepper"

const STEPS = [
  { title: "Cart", description: "3 items" },
  { title: "Shipping", description: "Address and speed" },
  { title: "Payment", description: "Card or invoice" },
  { title: "Review", description: "Place the order" },
]

function CheckoutStepper({ value }: { value: number }) {
  return (
    <Stepper value={value}>
      {STEPS.map((item, index) => (
        <StepperItem key={item.title} step={index + 1}>
          <StepperIndicator />
          <StepperContent>
            <StepperTitle>{item.title}</StepperTitle>
            <StepperDescription>{item.description}</StepperDescription>
          </StepperContent>
          {index < STEPS.length - 1 ? <StepperSeparator /> : null}
        </StepperItem>
      ))}
    </Stepper>
  )
}

function StepperExample() {
  const [step, setStep] = React.useState(2)
  return (
    <ExampleWrapper>
      <Example title="Checkout">
        <View className="gap-6 self-stretch">
          <CheckoutStepper value={step} />
          <View className="flex-row justify-end gap-2">
            <Button
              variant="outline"
              disabled={step === 1}
              onPress={() => setStep((value) => value - 1)}
            >
              Back
            </Button>
            <Button
              disabled={step > STEPS.length}
              onPress={() => setStep((value) => value + 1)}
            >
              {step === STEPS.length ? "Place order" : "Next"}
            </Button>
          </View>
        </View>
      </Example>
      <Example title="Starting out">
        <CheckoutStepper value={1} />
      </Example>
      <Example title="Every step done">
        <CheckoutStepper value={STEPS.length + 1} />
      </Example>
      <Example title="Numbers only">
        <Stepper value={3}>
          {[1, 2, 3, 4, 5].map((step) => (
            <StepperItem key={step} step={step}>
              <StepperIndicator />
              {step < 5 ? <StepperSeparator /> : null}
            </StepperItem>
          ))}
        </Stepper>
      </Example>
    </ExampleWrapper>
  )
}

export { StepperExample }
