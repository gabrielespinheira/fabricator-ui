"use client"

import * as React from "react"
import type { ThemeInput } from "@fabricator-ui/theme"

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
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/styles/base-fabricator/ui/dropdown-menu"
import { FabricatorScope } from "@/styles/base-fabricator/ui/fabricator-root"
import { Label } from "@/styles/base-fabricator/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/styles/base-fabricator/ui/select"
import { Switch } from "@/styles/base-fabricator/ui/switch"

const customers = [
  { value: "harbor", label: "Harbor Coffee" },
  { value: "fern", label: "Fern & Co" },
  { value: "ember", label: "Ember Studio" },
]
const brands: Record<string, ThemeInput> = {
  harbor: { primary: "#0e7490", radius: "xlarge" },
  fern: { primary: "#15803d", radius: "small" },
  ember: { primary: "#c2410c", radius: "large", density: "compact" },
}

export default function FabricatorScopeDemo() {
  const [customer, setCustomer] = React.useState("harbor")
  const [isDark, setIsDark] = React.useState(false)
  return (
    <div className="flex w-full max-w-sm flex-col gap-(--density-gap-16)">
      <div className="flex flex-wrap items-center justify-between gap-(--density-gap-12)">
        <Select
          items={customers}
          value={customer}
          onValueChange={(value) => value && setCustomer(value)}
        >
          <SelectTrigger aria-label="Customer" className="w-44">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {customers.map(({ value, label }) => (
              <SelectItem key={value} value={value}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Label>
          <Switch checked={isDark} onCheckedChange={setIsDark} />
          Dark
        </Label>
      </div>
      <FabricatorScope
        theme={brands[customer]}
        colorScheme={isDark ? "dark" : undefined}
      >
        <Card>
          <CardHeader>
            <CardTitle>$1,240.00</CardTitle>
            <CardDescription>Invoice 1042, due 14 February</CardDescription>
          </CardHeader>
          <CardContent>
            {customers.find(({ value }) => value === customer)?.label} sees this
            page in its own brand.
          </CardContent>
          <CardFooter className="gap-(--density-gap-8)">
            <Button>Pay invoice</Button>
            <DropdownMenu>
              <DropdownMenuTrigger render={<Button variant="outline" />}>
                More
              </DropdownMenuTrigger>
              <DropdownMenuContent>
                <DropdownMenuItem>Download PDF</DropdownMenuItem>
                <DropdownMenuItem>Ask a question</DropdownMenuItem>
                <DropdownMenuItem variant="destructive">
                  Dispute invoice
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </CardFooter>
        </Card>
      </FabricatorScope>
    </div>
  )
}
