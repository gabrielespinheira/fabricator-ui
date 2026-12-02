import {
  BoldIcon,
  ItalicIcon,
  StrikethroughIcon,
  UnderlineIcon,
} from "@/lib/site-icons"
import { Toggle } from "@/styles/base-fabricator/ui/toggle"

export function ToggleShowcase() {
  return (
    <div className="flex flex-col items-center gap-4">
      <div className="flex items-center gap-1">
        <Toggle aria-label="Bold" defaultPressed>
          <BoldIcon />
        </Toggle>
        <Toggle aria-label="Italic">
          <ItalicIcon />
        </Toggle>
        <Toggle aria-label="Underline">
          <UnderlineIcon />
        </Toggle>
        <Toggle aria-label="Strikethrough" disabled>
          <StrikethroughIcon />
        </Toggle>
      </div>
      <div className="flex items-center gap-2">
        <Toggle variant="outline" size="sm" defaultPressed>
          Compact
        </Toggle>
        <Toggle variant="outline">Default</Toggle>
        <Toggle variant="outline" size="lg">
          Spacious
        </Toggle>
      </div>
    </div>
  )
}
