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
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/styles/aria-fabricator/ui/dropdown-menu"
import {
  Toolbar,
  ToolbarButton,
  ToolbarSeparator,
  ToolbarToggleGroup,
  ToolbarToggleItem,
} from "@/styles/aria-fabricator/ui/toolbar"

export function ToolbarMenu() {
  const [textSize, setTextSize] = React.useState("body")

  return (
    <Toolbar aria-label="Formatting">
      <DropdownMenuTrigger>
        <ToolbarButton aria-label="Text size">
          <TypeIcon />
          <ChevronDownIcon data-icon="inline-end" />
        </ToolbarButton>
        <DropdownMenu className="w-40" placement="bottom start">
          <DropdownMenuGroup
            selectionMode="single"
            selectedKeys={[textSize]}
            onSelectionChange={(keys) => {
              const [next] = keys
              if (next !== undefined) setTextSize(String(next))
            }}
          >
            <DropdownMenuLabel>Text size</DropdownMenuLabel>
            <DropdownMenuItem id="title">Title</DropdownMenuItem>
            <DropdownMenuItem id="heading">Heading</DropdownMenuItem>
            <DropdownMenuItem id="body">Body</DropdownMenuItem>
            <DropdownMenuItem id="caption">Caption</DropdownMenuItem>
          </DropdownMenuGroup>
        </DropdownMenu>
      </DropdownMenuTrigger>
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
