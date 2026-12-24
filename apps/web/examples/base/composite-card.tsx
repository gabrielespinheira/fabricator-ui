"use client"

import * as React from "react"
import { BookmarkIcon, CheckIcon } from "@fabricator-ui/icons"

import {
  Button,
  Icon,
  Image,
  Surface,
  Text,
} from "@/styles/base-fabricator/lib/composite"

export function CompositeCard({
  level = 3,
  cover = true,
}: { level?: 3 | 1 | 5; cover?: boolean } = {}) {
  const [saved, setSaved] = React.useState(false)
  return (
    <Surface as="article" level={level} clip className="w-full max-w-64">
      {cover && (
        <Image
          src="/media/image-compare-after.webp"
          alt="Boats on the coast"
          ratio="2/1"
          className="w-full"
        />
      )}
      <Surface
        direction="row"
        align="center"
        justify="space-between"
        padding={4}
      >
        <Surface>
          <Text as="h2" variant="h4">
            Coastal study
          </Text>
          <Text variant="sm" tone="muted" tabular>
            12 photos
          </Text>
        </Surface>
        <Button
          size="icon"
          variant="ghost"
          aria-label="Save project"
          pressed={saved}
          onPress={() => setSaved(!saved)}
        >
          <Icon icon={saved ? CheckIcon : BookmarkIcon} />
        </Button>
      </Surface>
    </Surface>
  )
}
