"use client"

import * as React from "react"
import { SearchIcon, XIcon } from "@fabricator-ui/icons"

import {
  Button,
  Icon,
  Input,
  Surface,
  Text,
} from "@/styles/base-fabricator/lib/composite"

export function FilterCities() {
  const [query, setQuery] = React.useState("")
  const matches = ["Lisbon", "London", "Porto"].filter((city) =>
    city.toLowerCase().includes(query.trim().toLowerCase())
  )
  return (
    <Surface gap={3} className="w-full max-w-xs">
      <Input
        label="Filter cities"
        hideLabel
        placeholder="Filter cities"
        shape="pill"
        value={query}
        onValueChange={setQuery}
        start={<Icon icon={SearchIcon} />}
        end={
          query.length > 0 && (
            <Button
              size="icon-xs"
              variant="ghost"
              aria-label="Clear filter"
              onPress={() => setQuery("")}
            >
              <Icon icon={XIcon} />
            </Button>
          )
        }
      />
      <Text variant="sm" tone="muted" as="output">
        {matches.join(" · ") || "No matching cities"}
      </Text>
    </Surface>
  )
}
