"use client"

import * as React from "react"
import { SearchIcon, XIcon } from "@fabricator-ui/icons"

import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  InputGroupButton,
} from "@/styles/base-fabricator/ui/input-group"
export function OriginalSearchInput() {
  const [query, setQuery] = React.useState("Lisbon")
  return (
    <InputGroup className="max-w-xs">
      <InputGroupInput
        placeholder="Search projects"
        aria-label="Search projects"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
      />
      <InputGroupAddon>
        <SearchIcon />
      </InputGroupAddon>
      {query && (
        <InputGroupAddon align="inline-end">
          <InputGroupButton
            aria-label="Clear search"
            size="icon-xs"
            onClick={() => setQuery("")}
          >
            <XIcon />
          </InputGroupButton>
        </InputGroupAddon>
      )}
    </InputGroup>
  )
}
