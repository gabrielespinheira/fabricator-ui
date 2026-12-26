"use client"

import * as React from "react"
import { SearchIcon, XIcon } from "@fabricator-ui/icons"

import {
  Button,
  Icon,
  Input,
  Surface,
} from "@/styles/base-fabricator/lib/composite"

export function CompositeSearchInput({
  shape = "squircle",
}: { shape?: "squircle" | "rounded" | "pill" } = {}) {
  const [query, setQuery] = React.useState("Lisbon")
  return (
    <Surface className="w-full max-w-xs">
      <Input
        shape={shape}
        label="Search projects"
        hideLabel
        value={query}
        onValueChange={setQuery}
        placeholder="Search projects"
        start={<Icon icon={SearchIcon} />}
        end={
          query && (
            <Button
              variant="ghost"
              size="icon-xs"
              aria-label="Clear search"
              onPress={() => setQuery("")}
            >
              <Icon icon={XIcon} />
            </Button>
          )
        }
      />
    </Surface>
  )
}
