import { CheckIcon } from "@fabricator-ui/icons-react-native"
import { cn } from "cn"
import { View } from "react-native"

import { useSocialContext } from "@/registry/bases/__base__/blocks/social-01/hooks/use-social"
import {
  formatPollEnd,
  getPollResult,
  type SocialPoll,
} from "@/registry/bases/__base__/blocks/social-01/lib/social-model"
import { Button } from "@/registry/native/ui/button"
import { Text } from "@/registry/native/ui/text"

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
    <View className="gap-(--density-8)">
      <View className="gap-(--density-6)">
        {result.options.map((option) =>
          canVote ? (
            <Button
              key={option.id}
              variant="outline"
              className="h-(--density-36) justify-start px-(--density-12)"
              onPress={() => vote(postId, option.id)}
            >
              {option.label}
            </Button>
          ) : (
            <View
              key={option.id}
              accessible
              accessibilityLabel={`${option.label}, ${option.share}%${option.id === picked ? ", your vote" : ""}`}
              className="h-(--density-36) flex-row items-center gap-(--density-8) overflow-hidden rounded-(--radius-control) bg-muted px-(--density-12)"
            >
              <View
                className={cn(
                  "absolute inset-y-0 start-0",
                  option.isLeading ? "bg-primary/25" : "bg-foreground/10"
                )}
                style={{ width: `${option.share}%` }}
              />
              <Text
                lines={1}
                weight={option.isLeading ? "medium" : "regular"}
                className="min-w-0 shrink"
              >
                {option.label}
              </Text>
              {option.id === picked ? <CheckIcon size={16} /> : null}
              <Text tabular className="ms-auto">
                {option.share}%
              </Text>
            </View>
          )
        )}
      </View>
      <Text variant="sm" tone="muted" tabular>
        {`${result.total.toLocaleString("en-US")} ${result.total === 1 ? "vote" : "votes"} · ${formatPollEnd(poll.endsAt, now)}`}
      </Text>
    </View>
  )
}
