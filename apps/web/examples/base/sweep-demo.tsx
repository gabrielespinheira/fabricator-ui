"use client"

import * as React from "react"
import { CheckIcon } from "@fabricator-ui/icons"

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
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/styles/base-fabricator/ui/empty"
import { sweep } from "@/styles/base-fabricator/ui/sweep"

const lines = [
  { name: "Team plan, 5 seats", price: "$120.00" },
  { name: "Extra storage, 100 GB", price: "$8.00" },
]

// Stands in for the request a payment makes.
const pay = () => new Promise((resolve) => window.setTimeout(resolve, 900))

export function SweepDemo() {
  const [step, setStep] = React.useState<"order" | "paying" | "paid">("order")
  const title = React.useRef<HTMLDivElement>(null)

  const handlePay = async (button: HTMLElement) => {
    setStep("paying")
    await pay()
    await sweep(() => setStep("paid"), { from: button, colors: "green" })
    title.current?.focus()
  }

  return (
    <div className="flex min-h-80 w-full max-w-xs items-center justify-center">
      {step === "paid" ? (
        <Empty>
          <EmptyHeader>
            <EmptyMedia variant="icon" className="text-success-text">
              <CheckIcon />
            </EmptyMedia>
            <EmptyTitle ref={title} tabIndex={-1} className="outline-none">
              You&apos;re on Team
            </EmptyTitle>
            <EmptyDescription>
              The receipt for $128.00 is in your inbox.
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button variant="outline" onClick={() => setStep("order")}>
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
            <ul className="flex flex-col gap-(--density-8)">
              {lines.map((line) => (
                <li
                  key={line.name}
                  className="flex justify-between gap-(--density-gap-16)"
                >
                  <span className="text-muted-foreground">{line.name}</span>
                  <span className="tabular-nums">{line.price}</span>
                </li>
              ))}
            </ul>
          </CardContent>
          <CardFooter>
            <Button
              className="w-full"
              loading={step === "paying"}
              onClick={(event) => void handlePay(event.currentTarget)}
            >
              Pay $128.00
            </Button>
          </CardFooter>
        </Card>
      )}
    </div>
  )
}
