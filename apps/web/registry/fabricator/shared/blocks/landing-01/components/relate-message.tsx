import { Emoji } from "@fabricator-ui/icons/emoji"

import {
  getAuthorName,
  RelateAvatar,
} from "@/registry/bases/__base__/blocks/landing-01/components/relate-avatar"
import { type ChannelMessage } from "@/registry/bases/__base__/blocks/landing-01/lib/relate-data"
import { Toggle } from "@/registry/bases/__base__/ui/toggle"

/** One message in a team channel: who, when, what, and its reaction. */
export function RelateMessage({
  message,
  isReacted = false,
  onReact,
}: {
  message: ChannelMessage
  isReacted?: boolean
  /** Without it the reaction is only shown. */
  onReact?: () => void
}) {
  const { from, time, text, reaction } = message
  const name = getAuthorName(from)
  const count = reaction ? reaction.count + (isReacted ? 1 : 0) : 0

  return (
    <li className="flex animate-in gap-(--density-12) duration-sheet ease-enter fade-in-0 slide-in-from-bottom-1">
      <RelateAvatar person={from} />
      <div className="flex min-w-0 flex-1 flex-col items-start gap-0.5">
        <p className="flex items-baseline gap-(--density-8)">
          <span className="font-semibold">{name}</span>
          <span className="type-sm text-muted-foreground tabular-nums">
            {time}
          </span>
        </p>
        <p className="text-pretty">{text}</p>
        {reaction &&
          (onReact ? (
            <Toggle
              size="sm"
              variant="outline"
              pressed={isReacted}
              onPressedChange={onReact}
              aria-label={`React, ${count} so far`}
              className="mt-(--density-6) tabular-nums"
            >
              <Emoji emoji={reaction.emoji} />
              {count}
            </Toggle>
          ) : (
            <span className="mt-(--density-6) flex items-center gap-(--density-6) rounded-(--radius-control) bg-hover px-(--density-8) type-sm tabular-nums [&_svg]:size-(--density-icon-14)">
              <Emoji emoji={reaction.emoji} />
              {count}
            </span>
          ))}
      </div>
    </li>
  )
}
