"use client"

import * as React from "react"
import {
  BoldIcon,
  ChevronDownIcon,
  ItalicIcon,
  TypeIcon,
  UnderlineIcon,
} from "@fabricator-ui/icons"

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/styles/radix-fabricator/ui/dropdown-menu"
import {
  Toolbar,
  ToolbarButton,
  ToolbarSeparator,
  ToolbarToggleGroup,
  ToolbarToggleItem,
} from "@/styles/radix-fabricator/ui/toolbar"

export function ToolbarMenu() {
  const [textSize, setTextSize] = React.useState("body")

  return (
    <Toolbar aria-label="Formatting">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <ToolbarButton aria-label="Text size">
            <TypeIcon />
            <ChevronDownIcon data-icon="inline-end" />
          </ToolbarButton>
        </DropdownMenuTrigger>
        <DropdownMenuContent className="w-40" align="start">
          <DropdownMenuGroup>
            <DropdownMenuLabel>Text size</DropdownMenuLabel>
            <DropdownMenuRadioGroup
              value={textSize}
              onValueChange={setTextSize}
            >
              <DropdownMenuRadioItem value="title">Title</DropdownMenuRadioItem>
              <DropdownMenuRadioItem value="heading">
                Heading
              </DropdownMenuRadioItem>
              <DropdownMenuRadioItem value="body">Body</DropdownMenuRadioItem>
              <DropdownMenuRadioItem value="caption">
                Caption
              </DropdownMenuRadioItem>
            </DropdownMenuRadioGroup>
          </DropdownMenuGroup>
        </DropdownMenuContent>
      </DropdownMenu>
      <ToolbarSeparator />
      <ToolbarToggleGroup multiple aria-label="Text style">
        <ToolbarToggleItem value="bold" size="icon" aria-label="Bold">
          <BoldIcon />
        </ToolbarToggleItem>
        <ToolbarToggleItem value="italic" size="icon" aria-label="Italic">
          <ItalicIcon />
        </ToolbarToggleItem>
        <ToolbarToggleItem value="underline" size="icon" aria-label="Underline">
          <UnderlineIcon />
        </ToolbarToggleItem>
      </ToolbarToggleGroup>
    </Toolbar>
  )
}
