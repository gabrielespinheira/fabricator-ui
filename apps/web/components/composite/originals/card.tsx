"use client"

import * as React from "react"
import { BookmarkIcon, CheckIcon } from "@fabricator-ui/icons"

import { Button } from "@/styles/base-fabricator/ui/button"
import {
  Card,
  CardTitle,
  CardDescription,
  CardHeader,
  CardAction,
} from "@/styles/base-fabricator/ui/card"
export function OriginalCard() {
  const [saved, setSaved] = React.useState(false)
  return (
    <Card className="w-full max-w-64 pt-0">
      <img
        src="/media/image-compare-after.webp"
        className="aspect-2/1 w-full object-cover"
        alt="Boats on the coast"
      />
      <CardHeader>
        <CardTitle>Coastal study</CardTitle>
        <CardDescription>12 photos</CardDescription>
        <CardAction>
          <Button
            aria-label="Save project"
            aria-pressed={saved}
            size="icon"
            variant="ghost"
            onClick={() => setSaved(!saved)}
          >
            {saved ? <CheckIcon /> : <BookmarkIcon />}
          </Button>
        </CardAction>
      </CardHeader>
    </Card>
  )
}
