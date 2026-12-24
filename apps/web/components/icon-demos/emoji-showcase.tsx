import {
  AvocadoEmoji,
  CatFaceEmoji,
  ClappingHandsEmoji,
  BullseyeEmoji,
  FaceWithTearsOfJoyEmoji,
  FireEmoji,
  FlagBrazilEmoji,
  HotBeverageEmoji,
  PartyPopperEmoji,
  RainbowEmoji,
  RedHeartEmoji,
  RocketEmoji,
  SmilingFaceWithSunglassesEmoji,
  TechnologistEmoji,
  ThumbsUpEmoji,
  TropicalFishEmoji,
} from "@fabricator-ui/icons/emoji"

const EMOJI = [
  FaceWithTearsOfJoyEmoji,
  SmilingFaceWithSunglassesEmoji,
  ThumbsUpEmoji,
  ClappingHandsEmoji,
  RedHeartEmoji,
  FireEmoji,
  PartyPopperEmoji,
  RocketEmoji,
  BullseyeEmoji,
  CatFaceEmoji,
  TropicalFishEmoji,
  AvocadoEmoji,
  HotBeverageEmoji,
  RainbowEmoji,
  TechnologistEmoji,
  FlagBrazilEmoji,
]
const SIZES = [14, 16, 20, 24, 32]

/** The same emoji from a reaction's size up. */
export function EmojiShowcase() {
  return (
    <div className="not-prose flex flex-col gap-5 rounded-xl bg-surface-2 p-6 text-foreground shadow-surface-2">
      {SIZES.map((size, row) => (
        <div key={size} className="flex flex-wrap items-center gap-x-5 gap-y-3">
          <span className="w-10 shrink-0 text-[12px] text-muted-foreground">
            {size} px
          </span>
          <div className="flex flex-1 flex-wrap items-center gap-3">
            {EMOJI.map((Emoji, index) => (
              // One row is enough for a screen reader.
              <Emoji
                key={index}
                size={size}
                aria-hidden={row > 0 || undefined}
              />
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}
