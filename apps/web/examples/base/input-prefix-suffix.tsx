"use client"

import * as React from "react"
import {
  ArrowUpIcon,
  CopyIcon,
  EyeIcon,
  EyeOffIcon,
  MailIcon,
  SearchIcon,
} from "lucide-react"

import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
  InputGroupText,
  InputSearch,
} from "@/styles/base-fabricator/ui/input-group"
import { Kbd } from "@/styles/base-fabricator/ui/kbd"
import { Spinner } from "@/styles/base-fabricator/ui/spinner"

const densities = [
  { name: "small", label: "Small", className: "control-sm" },
  { name: "default", label: "Default", className: undefined },
  { name: "large", label: "Large", className: "control-lg" },
] as const

function PasswordInput({ id }: { id: string }) {
  const [isVisible, setIsVisible] = React.useState(false)
  return (
    <InputGroup>
      <InputGroupInput
        id={id}
        aria-label="Password"
        type={isVisible ? "text" : "password"}
        autoComplete="new-password"
        defaultValue="correct-horse"
      />
      <InputGroupAddon align="inline-end">
        <InputGroupButton
          size="icon-xs"
          aria-label={isVisible ? "Hide password" : "Show password"}
          aria-pressed={isVisible}
          onClick={() => setIsVisible(!isVisible)}
        >
          {isVisible ? <EyeOffIcon /> : <EyeIcon />}
        </InputGroupButton>
      </InputGroupAddon>
    </InputGroup>
  )
}

export function InputPrefixSuffix() {
  return (
    <div className="grid w-full max-w-3xl gap-(--density-gap-32) md:grid-cols-3">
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
              aria-label={`Search (${density.name})`}
              placeholder="Search docs"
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
              aria-label={`Website (${density.name})`}
              placeholder="fabricator.dev"
            />
            <InputGroupAddon>
              <InputGroupText>https://</InputGroupText>
            </InputGroupAddon>
          </InputGroup>
          <InputGroup>
            <InputGroupInput
              aria-label={`Price (${density.name})`}
              inputMode="decimal"
              placeholder="0.00"
            />
            <InputGroupAddon>
              <InputGroupText>$</InputGroupText>
            </InputGroupAddon>
            <InputGroupAddon align="inline-end">
              <InputGroupText>USD</InputGroupText>
            </InputGroupAddon>
          </InputGroup>
          <InputGroup>
            <InputGroupInput
              aria-label={`Email (${density.name})`}
              defaultValue="jordan"
            />
            <InputGroupAddon>
              <MailIcon />
            </InputGroupAddon>
            <InputGroupAddon align="inline-end">
              <InputGroupText>@fabricator.dev</InputGroupText>
            </InputGroupAddon>
          </InputGroup>
          <InputSearch
            aria-label={`Filter tasks (${density.name})`}
            defaultValue="Roadmap"
          />
          <InputGroup>
            <InputGroupInput
              aria-label={`Workspace (${density.name})`}
              defaultValue="Checking availability"
              readOnly
            />
            <InputGroupAddon align="inline-end">
              <Spinner />
            </InputGroupAddon>
          </InputGroup>
          <PasswordInput id={`input-prefix-password-${density.name}`} />
          <InputGroup>
            <InputGroupInput
              aria-label={`Invite link (${density.name})`}
              defaultValue="fabricator.dev/join/k3x9"
              readOnly
            />
            <InputGroupAddon align="inline-end">
              <InputGroupButton variant="secondary">
                <CopyIcon data-icon="inline-start" />
                Copy
              </InputGroupButton>
            </InputGroupAddon>
          </InputGroup>
          <InputGroup>
            <InputGroupInput
              aria-label={`Message (${density.name})`}
              placeholder="Ask anything"
            />
            <InputGroupAddon align="inline-end">
              <InputGroupButton
                size="icon-sm"
                variant="default"
                aria-label="Send"
              >
                <ArrowUpIcon />
              </InputGroupButton>
            </InputGroupAddon>
          </InputGroup>
        </div>
      ))}
    </div>
  )
}
