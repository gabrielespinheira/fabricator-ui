import {
  EmojiPicker,
  EmojiPickerContent,
  EmojiPickerSearch,
} from "@/styles/base-fabricator/ui/emoji-picker"

export function EmojiPickerCompact() {
  return (
    <EmojiPicker size="sm" columns={8} defaultSkinTone="medium">
      <EmojiPickerSearch />
      <EmojiPickerContent className="h-56" />
    </EmojiPicker>
  )
}
