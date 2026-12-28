"use client"

import * as React from "react"
import {
  AlignCenterIcon,
  AlignLeftIcon,
  AlignRightIcon,
  BoldIcon,
  ItalicIcon,
  StrikethroughIcon,
} from "@fabricator-ui/icons"
import { cn } from "cn"

import {
  Toolbar,
  ToolbarSeparator,
  ToolbarToggleGroup,
  ToolbarToggleItem,
} from "@/styles/base-fabricator/ui/toolbar"

const ALIGNMENT = {
  left: "text-start",
  center: "text-center",
  right: "text-end",
} as const

function isAlignment(value: string): value is keyof typeof ALIGNMENT {
  return value in ALIGNMENT
}

export function ToolbarToggleGroups() {
  const [alignment, setAlignment] =
    React.useState<keyof typeof ALIGNMENT>("left")
  const [styles, setStyles] = React.useState(["bold"])

  return (
    <div className="flex w-full max-w-xs flex-col items-center gap-(--density-gap-16)">
      <Toolbar aria-label="Paragraph">
        <ToolbarToggleGroup
          value={[alignment]}
          onValueChange={(value) => {
            const next = value[0]
            // A single group can release its item; alignment always has one.
            if (next && isAlignment(next)) setAlignment(next)
          }}
          aria-label="Alignment"
        >
          <ToolbarToggleItem value="left" size="icon" aria-label="Align left">
            <AlignLeftIcon />
          </ToolbarToggleItem>
          <ToolbarToggleItem
            value="center"
            size="icon"
            aria-label="Align center"
          >
            <AlignCenterIcon />
          </ToolbarToggleItem>
          <ToolbarToggleItem value="right" size="icon" aria-label="Align right">
            <AlignRightIcon />
          </ToolbarToggleItem>
        </ToolbarToggleGroup>
        <ToolbarSeparator />
        <ToolbarToggleGroup
          multiple
          value={styles}
          onValueChange={setStyles}
          aria-label="Text style"
        >
          <ToolbarToggleItem value="bold" size="icon" aria-label="Bold">
            <BoldIcon />
          </ToolbarToggleItem>
          <ToolbarToggleItem value="italic" size="icon" aria-label="Italic">
            <ItalicIcon />
          </ToolbarToggleItem>
          <ToolbarToggleItem
            value="strikethrough"
            size="icon"
            aria-label="Strikethrough"
          >
            <StrikethroughIcon />
          </ToolbarToggleItem>
        </ToolbarToggleGroup>
      </Toolbar>
      <p
        className={cn(
          "w-full type-sm text-pretty text-muted-foreground",
          ALIGNMENT[alignment],
          styles.includes("bold") && "font-semibold",
          styles.includes("italic") && "italic",
          styles.includes("strikethrough") && "line-through"
        )}
      >
        Fabricator UI ships one look across web, desktop and phones.
      </p>
    </div>
  )
}
