import {
  Maximize2Icon,
  MinusIcon,
  PlusIcon,
  ZoomInIcon,
  ZoomOutIcon,
} from "@fabricator-ui/icons"

import {
  Toolbar,
  ToolbarButton,
  ToolbarSeparator,
} from "@/styles/base-fabricator/ui/toolbar"

export function ToolbarVertical() {
  return (
    <div className="flex items-start gap-(--density-gap-16)">
      <Toolbar orientation="vertical" aria-label="Font size">
        <ToolbarButton size="icon" aria-label="Increase font size">
          <PlusIcon />
        </ToolbarButton>
        <ToolbarSeparator />
        <ToolbarButton size="icon" aria-label="Decrease font size">
          <MinusIcon />
        </ToolbarButton>
      </Toolbar>
      <Toolbar orientation="vertical" aria-label="Zoom">
        <ToolbarButton size="icon" aria-label="Zoom in">
          <ZoomInIcon />
        </ToolbarButton>
        <ToolbarSeparator />
        <ToolbarButton size="icon" aria-label="Zoom out">
          <ZoomOutIcon />
        </ToolbarButton>
        <ToolbarSeparator />
        <ToolbarButton size="icon" aria-label="Fit to screen">
          <Maximize2Icon />
        </ToolbarButton>
      </Toolbar>
      <Toolbar orientation="vertical" aria-label="Insert">
        <ToolbarButton>
          <PlusIcon data-icon="inline-start" />
          Block
        </ToolbarButton>
        <ToolbarButton>
          <ZoomInIcon data-icon="inline-start" />
          Search
        </ToolbarButton>
        <ToolbarSeparator />
        <ToolbarButton>
          <Maximize2Icon data-icon="inline-start" />
          Full screen
        </ToolbarButton>
      </Toolbar>
    </div>
  )
}
