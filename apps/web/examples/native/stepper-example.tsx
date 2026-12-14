import * as React from "react"
import { Example, ExampleWrapper } from "@/examples/native/example"
import {
  CreditCardIcon,
  PackageIcon,
  ShoppingBagIcon,
  TruckIcon,
} from "@fabricator-ui/icons-react-native"
import { View } from "react-native"

import { Button } from "@/registry/native/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/registry/native/ui/card"
import { Field, FieldGroup, FieldLabel } from "@/registry/native/ui/field"
import { Input } from "@/registry/native/ui/input"
import {
  Stepper,
  StepperContent,
  StepperDescription,
  StepperIndicator,
  StepperItem,
  StepperTitle,
  StepperTrigger,
} from "@/registry/native/ui/stepper"
import { Text } from "@/registry/native/ui/text"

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
          <FieldLabel>Name</FieldLabel>
          <Input defaultValue="Gabriel" />
        </Field>
        <Field>
          <FieldLabel>Email</FieldLabel>
          <Input
            defaultValue="gabriel@example.com"
            keyboardType="email-address"
          />
        </Field>
      </FieldGroup>
    )
  }
  if (step === 2) {
    return (
      <FieldGroup>
        <Field>
          <FieldLabel>Workspace name</FieldLabel>
          <Input defaultValue="Acme Inc" />
        </Field>
        <Field>
          <FieldLabel>Address</FieldLabel>
          <Input defaultValue="acme.fabricator.dev" autoCapitalize="none" />
        </Field>
      </FieldGroup>
    )
  }
  if (step === 3) {
    return (
      <Field>
        <FieldLabel>Emails</FieldLabel>
        <Input
          placeholder="maya@example.com, leo@example.com"
          autoCapitalize="none"
        />
      </Field>
    )
  }
  return (
    <View className="gap-2">
      <Text className="text-muted-foreground">Owner: Gabriel</Text>
      <Text className="text-muted-foreground">Workspace: Acme Inc</Text>
      <Text className="text-muted-foreground">
        Address: acme.fabricator.dev
      </Text>
    </View>
  )
}

function SetupFlow() {
  const [step, setStep] = React.useState(2)
  // Steps already visited stay reachable; the ones ahead open in order.
  const [furthest, setFurthest] = React.useState(2)
  const isDone = step > STEPS.length
  const current = STEPS[Math.min(step, STEPS.length) - 1]
  const goTo = (next: number) => {
    setStep(next)
    setFurthest((value) => Math.max(value, next))
  }
  return (
    <View className="gap-6 self-stretch">
      <Stepper value={step} onValueChange={goTo}>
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
        <CardFooter className="justify-end gap-2">
          {isDone ? (
            <Button
              variant="outline"
              onPress={() => {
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
                onPress={() => goTo(step - 1)}
              >
                Back
              </Button>
              <Button onPress={() => goTo(step + 1)}>
                {step === STEPS.length ? "Create" : "Next"}
              </Button>
            </>
          )}
        </CardFooter>
      </Card>
    </View>
  )
}

const SETUP = [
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
  { title: "Deploy", description: "The first build takes about a minute." },
]

function VerticalStepper() {
  const [step, setStep] = React.useState(3)
  return (
    <Stepper value={step} onValueChange={setStep} orientation="vertical">
      {SETUP.map((item, index) => (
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

const ORDER = [
  { title: "Cart", icon: <ShoppingBagIcon /> },
  { title: "Shipping", icon: <TruckIcon /> },
  { title: "Payment", icon: <CreditCardIcon /> },
  { title: "Delivered", icon: <PackageIcon /> },
]

function StepperExample() {
  return (
    <ExampleWrapper>
      <Example title="Setup with panels">
        <SetupFlow />
      </Example>
      <Example title="Vertical">
        <VerticalStepper />
      </Example>
      <Example title="Icons">
        <Stepper value={3}>
          {ORDER.map((item, index) => (
            <StepperItem key={item.title} step={index + 1}>
              <StepperIndicator>{item.icon}</StepperIndicator>
              <StepperContent>
                <StepperTitle>{item.title}</StepperTitle>
              </StepperContent>
            </StepperItem>
          ))}
        </Stepper>
      </Example>
      <Example title="Error and disabled">
        <Stepper value={3} orientation="vertical">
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
      </Example>
      <Example title="Bars">
        <View className="gap-8 self-stretch">
          <Stepper value={2} track>
            {["Upload", "Map columns", "Check rows", "Import"].map(
              (title, index) => (
                <StepperItem key={title} step={index + 1}>
                  <StepperIndicator />
                  <StepperContent>
                    <StepperTitle>{title}</StepperTitle>
                  </StepperContent>
                </StepperItem>
              )
            )}
          </Stepper>
          <Stepper value={3} track>
            {[1, 2, 3, 4, 5, 6].map((step) => (
              <StepperItem
                key={step}
                step={step}
                accessibilityLabel={`Step ${step}`}
              />
            ))}
          </Stepper>
        </View>
      </Example>
    </ExampleWrapper>
  )
}

export { StepperExample }
