"use client"

import * as React from "react"
import { FileTextIcon, PinIcon, Trash2Icon } from "@fabricator-ui/icons"

import {
  Button,
  ContextMenu,
  Icon,
  Surface,
  Text,
} from "@/styles/base-fabricator/lib/composite"

export function CompositeContextMenu({
  disabled = false,
  destructive = false,
}: { disabled?: boolean; destructive?: boolean } = {}) {
  const [result, setResult] = React.useState("Choose a document")
  return (
    <Surface gap={3} align="center">
      <ContextMenu
        actions={[
          {
            label: "Pin",
            icon: <Icon icon={PinIcon} />,
            disabled,
            onPress: (id) => setResult("Pinned " + id),
          },
          {
            label: "Show name",
            icon: <Icon icon={FileTextIcon} />,
            onPress: setResult,
          },
          ...(destructive
            ? [
                {
                  label: "Delete",
                  icon: <Icon icon={Trash2Icon} />,
                  destructive: true,
                  onPress: (id: string) =>
                    setResult("Delete requested for " + id),
                },
              ]
            : []),
        ]}
      >
        <Surface direction="row" gap={2}>
          {["Notes", "Outline"].map((id) => (
            <Button
              key={id}
              itemId={id}
              variant="outline"
              onPress={() => setResult(id)}
            >
              {id}
            </Button>
          ))}
        </Surface>
      </ContextMenu>
      <Text as="output" variant="sm" tone="muted">
        {result}
      </Text>
    </Surface>
  )
}
