import * as React from "react"
import { Example, ExampleWrapper } from "@/examples/native/example"
import { CheckIcon } from "@fabricator-ui/icons-react-native"
import { Appearance, View } from "react-native"
import { Uniwind, useUniwind } from "uniwind"

import { Button } from "@/registry/native/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/registry/native/ui/card"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/registry/native/ui/empty"
import { SlideToConfirm } from "@/registry/native/ui/slide-to-confirm"
import { sweep, type SweepOptions } from "@/registry/native/ui/sweep"
import { Text } from "@/registry/native/ui/text"
import { ToggleGroup, ToggleGroupItem } from "@/registry/native/ui/toggle-group"

function SweepExample() {
  return (
    <ExampleWrapper fit>
      <Example title="After paying">
        <SweepPayment />
      </Example>
      <Example title="Direction and colors">
        <SweepDirections />
      </Example>
      <Example title="After Slide to Confirm">
        <SweepSlideToConfirm />
      </Example>
    </ExampleWrapper>
  )
}

const wait = (milliseconds: number) =>
  new Promise((resolve) => setTimeout(resolve, milliseconds))

function SweepPayment() {
  const [step, setStep] = React.useState<"order" | "paying" | "paid">("order")

  const handlePay = async (from: SweepOptions["from"]) => {
    setStep("paying")
    await wait(900)
    await sweep(() => setStep("paid"), { from, colors: "green" })
  }

  return (
    <View className="min-h-72 w-full justify-center">
      {step === "paid" ? (
        <Empty>
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <CheckIcon />
            </EmptyMedia>
            <EmptyTitle>You're on Team</EmptyTitle>
            <EmptyDescription>
              The receipt for $128.00 is in your inbox.
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button variant="outline" onPress={() => setStep("order")}>
              Back to the order
            </Button>
          </EmptyContent>
        </Empty>
      ) : (
        <Card className="w-full">
          <CardHeader>
            <CardTitle>Upgrade to Team</CardTitle>
            <CardDescription>Billed monthly, cancel any time</CardDescription>
          </CardHeader>
          <CardContent>
            {[
              { name: "Team plan, 5 seats", price: "$120.00" },
              { name: "Extra storage, 100 GB", price: "$8.00" },
            ].map((line) => (
              <View
                key={line.name}
                className="flex-row justify-between gap-4 py-1"
              >
                <Text className="text-muted-foreground">{line.name}</Text>
                <Text className="tabular-nums">{line.price}</Text>
              </View>
            ))}
          </CardContent>
          <CardFooter>
            <Button
              className="flex-1"
              loading={step === "paying"}
              onPress={(event) => void handlePay(event.currentTarget)}
            >
              Pay $128.00
            </Button>
          </CardFooter>
        </Card>
      )}
    </View>
  )
}

const places = ["top", "right", "bottom", "left", "button"] as const

const palettes = {
  Primary: "primary",
  Blue: "blue",
  Ocean: ["cyan", "blue", "purple"],
  Sunset: ["orange", "red", "pink"],
  Meadow: ["green", "teal", "yellow"],
  Candy: ["pink", "purple", "blue"],
} satisfies Record<string, SweepOptions["colors"]>

const names = Object.keys(palettes) as (keyof typeof palettes)[]

function SweepDirections() {
  const { theme } = useUniwind()
  const [place, setPlace] = React.useState<(typeof places)[number]>("button")
  const [name, setName] = React.useState<(typeof names)[number]>("Ocean")

  // The change here is the theme's, so the old and the new screen are easy to tell apart.
  const turn = () => {
    const next = theme === "dark" ? "light" : "dark"
    Appearance.setColorScheme(next)
    Uniwind.setTheme(next)
  }

  return (
    <View className="w-full items-center gap-6">
      <Button
        onPress={(event) =>
          void sweep(turn, {
            from: place === "button" ? event.currentTarget : place,
            colors: palettes[name],
          })
        }
      >
        Turn the screen
      </Button>
      <ToggleGroup
        size="sm"
        className="flex-wrap justify-center"
        accessibilityLabel="Where the light comes from"
        value={[place]}
        onValueChange={([next]) => {
          const match = places.find((value) => value === next)
          if (match) setPlace(match)
        }}
      >
        {places.map((value) => (
          <ToggleGroupItem key={value} value={value}>
            {value}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
      <ToggleGroup
        size="sm"
        className="flex-wrap justify-center"
        accessibilityLabel="Colors"
        value={[name]}
        onValueChange={([next]) => {
          const match = names.find((value) => value === next)
          if (match) setName(match)
        }}
      >
        {names.map((value) => (
          <ToggleGroupItem key={value} value={value}>
            {value}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
    </View>
  )
}

function SweepSlideToConfirm() {
  const [isSent, setIsSent] = React.useState(false)
  const track = React.useRef<React.ComponentRef<typeof View>>(null)

  const send = async () => {
    await wait(900)
    // The track shows its check first.
    void wait(500).then(() =>
      sweep(() => setIsSent(true), { from: track, colors: "success" })
    )
  }

  return (
    <View className="w-full items-center gap-4">
      <Text className="text-2xl tabular-nums">$240.00</Text>
      <Text className="text-muted-foreground">
        {isSent ? "Maya has it now" : "To Maya Collins, today"}
      </Text>
      {isSent ? (
        <Button variant="outline" onPress={() => setIsSent(false)}>
          Send another
        </Button>
      ) : (
        <SlideToConfirm
          ref={track}
          confirmingLabel="Sending"
          confirmedLabel="Sent"
          onConfirm={send}
        >
          Slide to send
        </SlideToConfirm>
      )}
    </View>
  )
}

export { SweepExample }
