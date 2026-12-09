import {
  BoldIcon,
  ItalicIcon,
  Redo2Icon,
  UnderlineIcon,
  Undo2Icon,
} from "@fabricator-ui/icons"

import {
  Toolbar,
  ToolbarButton,
  ToolbarGroup,
  ToolbarSeparator,
  ToolbarToggleGroup,
  ToolbarToggleItem,
} from "@/styles/aria-fabricator/ui/toolbar"

export function ToolbarDisabled() {
  return (
    <Toolbar aria-label="Editing">
      <ToolbarGroup>
        <ToolbarButton size="icon" aria-label="Undo">
          <Undo2Icon />
        </ToolbarButton>
        <ToolbarButton size="icon" aria-label="Redo" isDisabled>
          <Redo2Icon />
        </ToolbarButton>
      </ToolbarGroup>
      <ToolbarSeparator />
      <ToolbarToggleGroup
        multiple
        defaultValue={["bold"]}
        aria-label="Text style"
      >
        <ToolbarToggleItem value="bold" size="icon" aria-label="Bold">
          <BoldIcon />
        </ToolbarToggleItem>
        <ToolbarToggleItem value="italic" size="icon" aria-label="Italic">
          <ItalicIcon />
        </ToolbarToggleItem>
        <ToolbarToggleItem
          value="underline"
          size="icon"
          aria-label="Underline"
          isDisabled
        >
          <UnderlineIcon />
        </ToolbarToggleItem>
      </ToolbarToggleGroup>
    </Toolbar>
  )
}
