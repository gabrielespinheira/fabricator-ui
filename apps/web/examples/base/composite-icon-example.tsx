"use client"

import * as React from "react"
import { BookmarkIcon, CheckIcon } from "@fabricator-ui/icons"

import {
  Button,
  Icon,
  Surface,
  Text,
} from "@/styles/base-fabricator/lib/composite"

export function SaveArticle() {
  const [saved, setSaved] = React.useState(false)
  return (
    <Surface level={3} direction="row" gap={6} align="center" padding={3}>
      <Surface gap={1}>
        <Text weight="medium">Field notes</Text>
        <Text variant="sm" tone="muted" as="output">
          {saved ? "In reading list" : "6 min read"}
        </Text>
      </Surface>
      <Button
        size="icon"
        variant="outline"
        aria-label="Save article"
        pressed={saved}
        onPress={() => setSaved(!saved)}
      >
        <Icon icon={saved ? CheckIcon : BookmarkIcon} size={18} />
      </Button>
    </Surface>
  )
}
