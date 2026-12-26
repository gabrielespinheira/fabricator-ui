import {
  BoldIcon,
  ItalicIcon,
  LinkIcon,
  UnderlineIcon,
} from "@fabricator-ui/icons"

import {
  Toolbar,
  ToolbarButton,
  ToolbarSeparator,
  ToolbarToggleGroup,
  ToolbarToggleItem,
} from "@/styles/base-fabricator/ui/toolbar"

const SIZES = ["sm", "default", "lg"] as const

export function ToolbarSizes() {
  return (
    <div className="flex flex-col items-center gap-(--density-gap-16)">
      {SIZES.map((size) => (
        <Toolbar key={size} size={size} aria-label={`Formatting, ${size}`}>
          <ToolbarToggleGroup multiple aria-label="Text style">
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
          </ToolbarToggleGroup>
          <ToolbarSeparator />
          <ToolbarButton>
            <LinkIcon data-icon="inline-start" />
            Link
          </ToolbarButton>
        </Toolbar>
      ))}
    </div>
  )
}
