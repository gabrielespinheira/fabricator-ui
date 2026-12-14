import {
  BoldIcon,
  ItalicIcon,
  LinkIcon,
  StrikethroughIcon,
  UnderlineIcon,
} from "@fabricator-ui/icons"

import { Button } from "@/styles/base-fabricator/ui/button"
import { Kbd, KbdGroup } from "@/styles/base-fabricator/ui/kbd"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/styles/base-fabricator/ui/tooltip"

const ACTIONS = [
  { label: "Bold", icon: BoldIcon, keys: ["⌘", "B"] },
  { label: "Italic", icon: ItalicIcon, keys: ["⌘", "I"] },
  { label: "Underline", icon: UnderlineIcon, keys: ["⌘", "U"] },
  { label: "Strikethrough", icon: StrikethroughIcon, keys: ["⌘", "⇧", "X"] },
  { label: "Link", icon: LinkIcon, keys: ["⌘", "K"] },
]

// Icon buttons, each naming itself and its shortcut on hover or focus.
export function TooltipShowcase() {
  return (
    <div className="flex flex-col items-center gap-4">
      <div className="flex items-center gap-1">
        {ACTIONS.map(({ label, icon: Icon, keys }) => (
          <Tooltip key={label}>
            <TooltipTrigger
              render={<Button variant="ghost" size="icon" aria-label={label} />}
            >
              <Icon />
            </TooltipTrigger>
            <TooltipContent className="flex items-center gap-2">
              {label}
              <KbdGroup>
                {keys.map((key) => (
                  <Kbd key={key}>{key}</Kbd>
                ))}
              </KbdGroup>
            </TooltipContent>
          </Tooltip>
        ))}
      </div>
      <p className="text-sm text-muted-foreground">Point at a button.</p>
    </div>
  )
}
