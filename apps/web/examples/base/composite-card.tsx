"use client"

import * as React from "react"
import { CheckIcon, BookmarkIcon } from "@fabricator-ui/icons"

import {
  Surface,
  Image,
  Text,
  Button,
  Icon,
} from "@/styles/base-fabricator/lib/composite"

export function CompositeCard({
  level = 3,
  cover = true,
}: { level?: 3 | 1 | 5; cover?: boolean } = {}) {
  const [saved, setSaved] = React.useState(false)
  return (
    <Surface level={level} className="w-full max-w-64 overflow-hidden">
      {cover && (
        <Image
          src="/media/image-compare-after.webp"
          alt="Boats on the coast"
          ratio="2/1"
          className="w-full rounded-none"
        />
      )}
      <Surface
        direction="row"
        align="center"
        justify="space-between"
        padding={4}
      >
        <Surface>
          <Text variant="subtitle">Coastal study</Text>
          <Text variant="caption">12 photos</Text>
        </Surface>
        <Button
          size="icon"
          variant="ghost"
          aria-label="Save project"
          aria-pressed={saved}
          onPress={() => setSaved(!saved)}
        >
          <Icon icon={saved ? CheckIcon : BookmarkIcon} />
        </Button>
      </Surface>
    </Surface>
  )
}
