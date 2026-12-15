import {
  AlignCenterIcon,
  AlignLeftIcon,
  AlignRightIcon,
  BoldIcon,
  BracesIcon,
  ItalicIcon,
  LinkIcon,
  ListIcon,
  MessageCircleIcon,
  SmilePlusIcon,
  UnderlineIcon,
} from "@fabricator-ui/icons"

import {
  Toolbar,
  ToolbarButton,
  ToolbarGroup,
  ToolbarSeparator,
  ToolbarToggleGroup,
  ToolbarToggleItem,
} from "@/styles/base-fabricator/ui/toolbar"

export function ToolbarOverflow() {
  return (
    <div className="w-full max-w-60">
      <Toolbar aria-label="Formatting">
        <ToolbarGroup>
          <ToolbarButton size="icon" aria-label="Add comment">
            <MessageCircleIcon />
          </ToolbarButton>
          <ToolbarButton size="icon" aria-label="Add reaction">
            <SmilePlusIcon />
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
          >
            <UnderlineIcon />
          </ToolbarToggleItem>
          <ToolbarToggleItem value="code" size="icon" aria-label="Code">
            <BracesIcon />
          </ToolbarToggleItem>
        </ToolbarToggleGroup>
        <ToolbarSeparator />
        <ToolbarToggleGroup defaultValue={["left"]} aria-label="Alignment">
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
        <ToolbarGroup>
          <ToolbarButton size="icon" aria-label="Bulleted list">
            <ListIcon />
          </ToolbarButton>
          <ToolbarButton size="icon" aria-label="Insert link">
            <LinkIcon />
          </ToolbarButton>
        </ToolbarGroup>
      </Toolbar>
    </div>
  )
}
