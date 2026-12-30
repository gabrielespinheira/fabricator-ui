"use client"

import { cn } from "cn"

import { socialIcons } from "@/registry/bases/__base__/blocks/social-01/components/social-icons"
import { useSocialContext } from "@/registry/bases/__base__/blocks/social-01/hooks/use-social"
import {
  formatPollEnd,
  getPollResult,
  type SocialPoll,
} from "@/registry/bases/__base__/blocks/social-01/lib/social-model"
import { Button } from "@/registry/bases/__base__/ui/button"
import { Progress } from "@/registry/bases/__base__/ui/progress"

/** Answers to pick from. Picking one shows what everybody said. */
export function SocialPollView({
  postId,
  poll,
}: {
  postId: string
  poll: SocialPoll
}) {
  const { library, meId, getPost, now, vote } = useSocialContext()
  const picked = library.votes[postId]
  const result = getPollResult(poll, picked, now)
  // Whoever asked sees how it's going.
  const canVote = result.canVote && getPost(postId)?.authorId !== meId
  return (
    <div className="flex flex-col gap-(--density-8)">
      <ul className="flex flex-col gap-(--density-6)">
        {result.options.map((option) => (
          <li key={option.id}>
            {canVote ? (
              <Button
                variant="outline"
                className="h-(--density-36) w-full justify-start px-(--density-12)"
                onClick={() => vote(postId, option.id)}
              >
                <span className="truncate">{option.label}</span>
              </Button>
            ) : (
              <div className="relative flex h-(--density-36) items-center gap-(--density-8) overflow-hidden rounded-(--radius-control) px-(--density-12) type-base">
                <Progress
                  aria-label={option.label}
                  value={option.share}
                  className={cn(
                    "absolute inset-0 **:data-[slot=progress-track]:h-full **:data-[slot=progress-track]:rounded-none",
                    option.isLeading
                      ? "**:data-[slot=progress-indicator]:bg-primary/25"
                      : "**:data-[slot=progress-indicator]:bg-foreground/10"
                  )}
                />
                <span
                  className={cn(
                    "relative flex min-w-0 items-center gap-(--density-6) [&_svg]:size-(--density-icon-16) [&_svg]:shrink-0",
                    option.isLeading && "font-medium"
                  )}
                >
                  <span className="truncate">{option.label}</span>
                  {option.id === picked && (
                    <>
                      {socialIcons.check}
                      <span className="sr-only">Your vote</span>
                    </>
                  )}
                </span>
                <span className="relative ms-auto tabular-nums" aria-hidden>
                  {option.share}%
                </span>
              </div>
            )}
          </li>
        ))}
      </ul>
      <p className="type-sm text-muted-foreground tabular-nums">
        {result.total.toLocaleString("en-US")}{" "}
        {result.total === 1 ? "vote" : "votes"} ·{" "}
        {formatPollEnd(poll.endsAt, now)}
      </p>
    </div>
  )
}
