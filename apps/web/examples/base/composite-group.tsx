"use client"

import {
  Button,
  Group,
  Surface,
  Text,
} from "@/styles/base-fabricator/lib/composite"

export function CompositeGroup({
  initialTab = "Design",
}: { initialTab?: string } = {}) {
  const tabs = [
    { id: "Design", content: "12 screens ready for review" },
    { id: "Code", content: "3 branches in progress" },
    { id: "Activity", content: "Ana published a new version" },
  ]
  return (
    <Surface align="center" gap={3}>
      <Group key={initialTab} selection="tabs" defaultValue={[initialTab]}>
        <Surface
          role="tablist"
          aria-label="Project"
          direction="row"
          level={2}
          padding={1}
          className="density-compact"
        >
          {tabs.map(({ id }) => (
            <Button key={id} itemId={id} variant="ghost">
              {id}
            </Button>
          ))}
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
