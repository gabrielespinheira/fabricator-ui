"use client"

import * as React from "react"

import { ArrowRightIcon, PlusIcon, Trash2Icon } from "@/lib/site-icons"
import { Button } from "@/styles/base-fabricator/ui/button"
import { Spinner } from "@/styles/base-fabricator/ui/spinner"

export function ButtonShowcase() {
  const [isPublishing, setIsPublishing] = React.useState(false)

  return (
    <div className="flex flex-col items-center gap-4">
      <div className="flex flex-wrap items-center justify-center gap-2">
        <Button>Primary</Button>
        <Button variant="secondary">Secondary</Button>
        <Button variant="outline">Outline</Button>
        <Button variant="ghost">Ghost</Button>
      </div>
      <div className="flex flex-wrap items-center justify-center gap-2">
        <Button variant="outline" size="sm">
          <PlusIcon data-icon="inline-start" />
          New
        </Button>
        <Button variant="destructive">
          <Trash2Icon data-icon="inline-start" />
          Delete
        </Button>
        <Button variant="outline" size="icon" aria-label="Next">
          <ArrowRightIcon />
        </Button>
      </div>
      <Button
        disabled={isPublishing}
        onClick={() => {
          setIsPublishing(true)
          setTimeout(() => setIsPublishing(false), 1600)
        }}
      >
        {isPublishing && <Spinner data-icon="inline-start" />}
        {isPublishing ? "Publishing" : "Publish"}
      </Button>
    </div>
  )
}
