"use client"

import * as React from "react"
import { ArrowUpRightIcon } from "@fabricator-ui/icons"

import {
  Button,
  Icon,
  Surface,
  Text,
} from "@/styles/base-fabricator/lib/composite"

export function ProjectActions() {
  const [archived, setArchived] = React.useState(false)
  return (
    <Surface gap={3} align="center">
      <Text as="output" variant="label">
        {archived ? "Project archived" : "Project active"}
      </Text>
      <Surface direction="row" align="center" gap={2}>
        <Button
          variant={archived ? "outline" : "destructive"}
          onPress={() => setArchived(!archived)}
        >
          {archived ? "Undo" : "Archive"}
        </Button>
        <Button variant="ghost" href="/docs" target="_blank" rel="noopener">
          Read docs <Icon icon={ArrowUpRightIcon} />
        </Button>
      </Surface>
    </Surface>
  )
}
