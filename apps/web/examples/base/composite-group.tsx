"use client"

import * as React from "react"

import {
  Button,
  Group,
  Surface,
  Text,
} from "@/styles/base-fabricator/lib/composite"

export function CompositeGroup({
  initialTab = "Design",
  selection = "tabs",
}: {
  initialTab?: string
  selection?: "tabs" | "single" | "multiple"
} = {}) {
  const [values, setValues] = React.useState([initialTab])
  const tabs = [
    { id: "Design", content: "12 screens ready for review" },
    { id: "Code", content: "3 branches in progress" },
    { id: "Activity", content: "Ana published a new version" },
  ]
  const buttons = tabs.map(({ id }) => (
    <Button key={id} itemId={id} variant="ghost">
      {id}
    </Button>
  ))
  if (selection !== "tabs")
    return (
      <Surface align="center" gap={3}>
        <Group
          key={selection + initialTab}
          selection={selection}
          defaultValue={initialTab}
          onValueChange={setValues}
        >
          <Surface
            role="group"
            aria-label="Project views"
            direction="row"
            level={2}
            padding={1}
            className="density-compact"
          >
            {buttons}
          </Surface>
        </Group>
        <Text variant="caption" aria-live="polite">
          {values.length ? values.join(", ") : "Nothing selected"}
        </Text>
      </Surface>
    )
  return (
    <Surface align="center" gap={3}>
      <Group key={initialTab} selection="tabs" defaultValue={initialTab}>
        <Surface
          role="tablist"
          aria-label="Project"
          direction="row"
          level={2}
          padding={1}
          className="density-compact"
        >
          {buttons}
        </Surface>
        {tabs.map(({ id, content }) => (
          <Surface key={id} panelFor={id}>
            <Text>{content}</Text>
          </Surface>
        ))}
      </Group>
    </Surface>
  )
}
