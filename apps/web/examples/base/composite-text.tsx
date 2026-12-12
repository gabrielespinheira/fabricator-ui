"use client"

import * as React from "react"

import { Text } from "@/styles/base-fabricator/lib/composite"

export function CompositeText({
  as = "h1",
  variant = "title",
  editable = true,
}: {
  as?: "h1" | "h2" | "h3" | "h4" | "p" | "span"
  variant?: "title" | "metric" | "subtitle" | "body" | "label" | "caption"
  editable?: boolean
} = {}) {
  const [title, setTitle] = React.useState("Design review")
  return (
    <div className="grid w-full max-w-72 gap-3 text-center text-balance">
      <Text variant="caption">Studio notes · 04</Text>
      <Text
        as={as}
        variant={variant}
        editable={editable}
        className="text-balance [&>button]:text-center"
        placeholder="Untitled project"
        editLabel="Project name"
        onCommit={(value) => setTitle(value.trim())}
      >
        {title}
      </Text>
      <Text as="p" variant="body" className="text-muted-foreground">
        Bring the latest sketches and one question for the team.
      </Text>
    </div>
  )
}
