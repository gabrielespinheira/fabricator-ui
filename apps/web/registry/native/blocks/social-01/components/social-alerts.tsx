import {
  HeartIcon,
  MessageCircleIcon,
  RepeatIcon,
  UserIcon,
} from "@fabricator-ui/icons-react-native"
import { Pressable, View } from "react-native"
import { useResolveClassNames } from "uniwind"

import { useSocialContext } from "@/registry/bases/__base__/blocks/social-01/hooks/use-social"
import {
  ALERT_WORDS,
  formatAgo,
  formatPeople,
  type SocialAlert,
} from "@/registry/bases/__base__/blocks/social-01/lib/social-model"
import { SocialAvatar } from "@/registry/native/blocks/social-01/components/social-controls"
import { AppShellContent } from "@/registry/native/ui/app-shell"
import { AvatarGroup } from "@/registry/native/ui/avatar"
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/registry/native/ui/empty"
import { Text, TextStyle } from "@/registry/native/ui/text"

const MARKS = {
  like: { icon: HeartIcon, className: "text-destructive-text" },
  repost: { icon: RepeatIcon, className: "text-success-text" },
  follow: { icon: UserIcon, className: "text-primary-text" },
  reply: { icon: MessageCircleIcon, className: "text-primary-text" },
}

function AlertMark({ kind }: { kind: SocialAlert["kind"] }) {
  const { icon: Icon, className } = MARKS[kind]
  const { color } = useResolveClassNames(className)
  return (
    <View className="size-(--density-32) shrink-0 items-center justify-center">
      <TextStyle className={className}>
        <Icon
          size={20}
          fill={kind === "like" && typeof color === "string" ? color : "none"}
        />
      </TextStyle>
    </View>
  )
}

/** What happened to your posts while you were away. */
export function SocialAlerts() {
  const { alerts, getPerson, getPost, newAlertsFrom, now, open } =
    useSocialContext()
  return (
    <AppShellContent>
      {alerts.length === 0 ? (
        <Empty className="py-(--density-gap-64)">
          <EmptyHeader>
            <EmptyTitle>Nothing yet</EmptyTitle>
            <EmptyDescription>
              Replies, likes and new followers show up here.
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : null}
      {alerts.map(({ id, kind, at, personIds, others, postId }) => {
        const people = personIds.flatMap((person) => getPerson(person) ?? [])
        const post = getPost(postId)
        const isNew = at > newAlertsFrom
        const [first] = people
        const names = formatPeople(
          people.map(({ name }) => name),
          others
        )
        return (
          <Pressable
            key={id}
            accessibilityRole="button"
            accessibilityLabel={`${isNew ? "New: " : ""}${names} ${ALERT_WORDS[kind]}, ${formatAgo(at, now)}`}
            className="w-full max-w-160 flex-row gap-(--density-12) self-center border-b border-border px-(--density-16) py-(--density-14) active:bg-hover/50"
            onPress={() => {
              if (post) open({ kind: "post", id: post.id })
              else if (first) open({ kind: "profile", id: first.id })
            }}
          >
            <AlertMark kind={kind} />
            <View className="min-w-0 flex-1 gap-(--density-6)">
              <View className="flex-row items-center justify-between gap-(--density-12)">
                <AvatarGroup pointerEvents="none">
                  {people.map((person) => (
                    <SocialAvatar key={person.id} person={person} />
                  ))}
                </AvatarGroup>
                <View className="flex-row items-center gap-(--density-8)">
                  <Text variant="sm" tone="muted">
                    {formatAgo(at, now)}
                  </Text>
                  {isNew ? (
                    <View className="size-2 rounded-full bg-primary-mark" />
                  ) : null}
                </View>
              </View>
              <Text>
                <Text weight="medium">{names}</Text> {ALERT_WORDS[kind]}
              </Text>
              {post ? (
                <Text tone="muted" lines={2}>
                  {post.text}
                </Text>
              ) : null}
            </View>
          </Pressable>
        )
      })}
    </AppShellContent>
  )
}
