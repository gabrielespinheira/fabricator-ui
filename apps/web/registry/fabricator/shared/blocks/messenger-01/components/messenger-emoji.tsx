import {
  ClappingHandsEmoji,
  EyesEmoji,
  FaceWithOpenMouthEmoji,
  FaceWithTearsOfJoyEmoji,
  RedHeartEmoji,
  ThumbsUpEmoji,
  type EmojiComponent,
} from "@fabricator-ui/icons/emoji"

// The quick reactions, drawn. Import another emoji to add its drawing.
const DRAWINGS: Partial<Record<string, EmojiComponent>> = {
  "👍": ThumbsUpEmoji,
  "❤️": RedHeartEmoji,
  "😂": FaceWithTearsOfJoyEmoji,
  "😮": FaceWithOpenMouthEmoji,
  "👏": ClappingHandsEmoji,
  "👀": EyesEmoji,
}

/** A reaction, or the character itself when it has no drawing here. */
export function MessengerEmoji({
  emoji,
  className,
}: {
  emoji: string
  className?: string
}) {
  const Drawing = DRAWINGS[emoji]
  // Its button already says what it means.
  return Drawing ? (
    <Drawing aria-hidden className={className} />
  ) : (
    <span aria-hidden>{emoji}</span>
  )
}
