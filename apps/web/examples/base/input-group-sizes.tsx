"use client"

import {
  ArrowUpIcon,
  ChevronDownIcon,
  GlobeIcon,
  SearchIcon,
} from "lucide-react"

import { Badge } from "@/styles/base-fabricator/ui/badge"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/styles/base-fabricator/ui/dropdown-menu"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
  InputGroupText,
} from "@/styles/base-fabricator/ui/input-group"
import { Kbd } from "@/styles/base-fabricator/ui/kbd"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/styles/base-fabricator/ui/select"
import { Spinner } from "@/styles/base-fabricator/ui/spinner"

const densities = [
  { name: "small", label: "Small", className: "control-sm" },
  { name: "default", label: "Default", className: undefined },
  { name: "large", label: "Large", className: "control-lg" },
] as const

const currencies = [
  { label: "USD", value: "usd" },
  { label: "EUR", value: "eur" },
  { label: "GBP", value: "gbp" },
]

export function InputGroupSizes() {
  return (
    <div className="grid w-full max-w-4xl gap-(--density-gap-32) md:grid-cols-3">
      {densities.map((density) => (
        <div
          key={density.name}
          className={`flex flex-col gap-(--density-gap-12) ${density.className ?? ""}`}
        >
          <p className="type-xs font-medium text-muted-foreground">
            {density.label}
          </p>
          <InputGroup>
            <InputGroupInput
              placeholder="Search..."
              aria-label={`Search (${density.name})`}
            />
            <InputGroupAddon>
              <SearchIcon />
            </InputGroupAddon>
            <InputGroupAddon align="inline-end">
              <Kbd>⌘K</Kbd>
            </InputGroupAddon>
          </InputGroup>
          <InputGroup>
            <InputGroupInput
              placeholder="fabricator"
              aria-label={`Workspace URL (${density.name})`}
            />
            <InputGroupAddon>
              <GlobeIcon />
            </InputGroupAddon>
            <InputGroupAddon>
              <InputGroupText>app.dev/</InputGroupText>
            </InputGroupAddon>
            <InputGroupAddon align="inline-end">
              <InputGroupButton
                size="icon-xs"
                variant="default"
                aria-label="Submit"
              >
                <ArrowUpIcon />
              </InputGroupButton>
            </InputGroupAddon>
          </InputGroup>
          <InputGroup>
            <InputGroupInput
              defaultValue="Quarterly report"
              aria-label={`Document title (${density.name})`}
            />
            <InputGroupAddon align="inline-end">
              <InputGroupText>Saving</InputGroupText>
              <Spinner />
            </InputGroupAddon>
          </InputGroup>
          <InputGroup>
            <InputGroupInput
              inputMode="decimal"
              placeholder="0.00"
              aria-label={`Amount (${density.name})`}
            />
            <InputGroupAddon>
              <InputGroupText>$</InputGroupText>
            </InputGroupAddon>
            <InputGroupAddon align="inline-end">
              <Select items={currencies} defaultValue="usd">
                <SelectTrigger aria-label={`Currency (${density.name})`}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent align="end">
                  {currencies.map((currency) => (
                    <SelectItem key={currency.value} value={currency.value}>
                      {currency.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </InputGroupAddon>
          </InputGroup>
          <InputGroup>
            <InputGroupInput
              placeholder="Find a file"
              aria-label={`File search (${density.name})`}
            />
            <InputGroupAddon align="inline-end">
              <Badge variant="secondary">Beta</Badge>
            </InputGroupAddon>
            <InputGroupAddon align="inline-end">
              <DropdownMenu>
                <DropdownMenuTrigger
                  render={<InputGroupButton variant="ghost" />}
                >
                  Docs
                  <ChevronDownIcon data-icon="inline-end" />
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuGroup>
                    <DropdownMenuItem>Docs</DropdownMenuItem>
                    <DropdownMenuItem>Blog</DropdownMenuItem>
                    <DropdownMenuItem>Changelog</DropdownMenuItem>
                  </DropdownMenuGroup>
                </DropdownMenuContent>
              </DropdownMenu>
            </InputGroupAddon>
          </InputGroup>
        </div>
      ))}
    </div>
  )
}
