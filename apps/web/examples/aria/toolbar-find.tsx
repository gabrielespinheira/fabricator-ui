"use client"

import * as React from "react"
import { ChevronDownIcon, ChevronUpIcon, XIcon } from "@fabricator-ui/icons"

import {
  Toolbar,
  ToolbarButton,
  ToolbarInput,
} from "@/styles/aria-fabricator/ui/toolbar"

const MATCHES = 7

export function ToolbarFind() {
  const [query, setQuery] = React.useState("toolbar")
  const [match, setMatch] = React.useState(2)
  const total = query ? MATCHES : 0
  const hasMatches = total > 0

  return (
    <Toolbar aria-label="Find in page" className="w-full max-w-sm">
      <ToolbarInput
        aria-label="Find"
        placeholder="Find in page"
        value={query}
        onChange={(event) => {
          setQuery(event.target.value)
          setMatch(1)
        }}
      />
      <span
        aria-live="polite"
        className="shrink-0 px-(--density-6) text-muted-foreground tabular-nums"
      >
        {hasMatches ? `${match}/${total}` : "0/0"}
      </span>
      <ToolbarButton
        size="icon"
        aria-label="Previous match"
        isDisabled={!hasMatches}
        onPress={() =>
          setMatch((current) => (current > 1 ? current - 1 : total))
        }
      >
        <ChevronUpIcon />
      </ToolbarButton>
      <ToolbarButton
        size="icon"
        aria-label="Next match"
        isDisabled={!hasMatches}
        onPress={() =>
          setMatch((current) => (current < total ? current + 1 : 1))
        }
      >
        <ChevronDownIcon />
      </ToolbarButton>
      <ToolbarButton
        size="icon"
        aria-label="Clear search"
        onPress={() => setQuery("")}
      >
        <XIcon />
      </ToolbarButton>
    </Toolbar>
  )
}
