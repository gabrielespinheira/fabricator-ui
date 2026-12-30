import * as React from "react"
import {
  ArrowUpIcon,
  ClockIcon,
  Trash2Icon,
} from "@fabricator-ui/icons-react-native"
import { View } from "react-native"

import { useVideoContext } from "@/registry/bases/__base__/blocks/video-01/hooks/use-video"
import {
  useVideoComments,
  type VideoCommentOrder,
} from "@/registry/bases/__base__/blocks/video-01/hooks/use-video-comments"
import { ME } from "@/registry/bases/__base__/blocks/video-01/lib/video-data"
import {
  formatAgo,
  formatCount,
  splitMoments,
  type VideoComment,
  type VideoItem,
  type VideoPerson,
} from "@/registry/bases/__base__/blocks/video-01/lib/video-model"
import { formatVideoTime } from "@/registry/bases/__base__/lib/video-player-model"
import {
  LikeIcon,
  notifyVideo,
} from "@/registry/native/blocks/video-01/components/video-controls"
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@/registry/native/ui/avatar"
import { Button } from "@/registry/native/ui/button"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupTextarea,
} from "@/registry/native/ui/input-group"
import { Skeleton } from "@/registry/native/ui/skeleton"
import { Text } from "@/registry/native/ui/text"
import { ToggleGroup, ToggleGroupItem } from "@/registry/native/ui/toggle-group"

function PersonAvatar({ person }: { person: VideoPerson }) {
  return (
    <Avatar>
      {person.image ? (
        <AvatarImage source={{ uri: person.image }} alt="" />
      ) : null}
      <AvatarFallback>
        {person.name
          .split(" ")
          .map((word) => word.slice(0, 1))
          .join("")}
      </AvatarFallback>
    </Avatar>
  )
}

/** What people say about a video. A time in a comment plays from there. */
export function VideoComments({
  video,
  onSeek,
}: {
  video: VideoItem
  onSeek: (seconds: number) => void
}) {
  const comments = useVideoComments(video.id, {
    onSaveError: () =>
      notifyVideo("Couldn’t save that comment, so it was put back."),
  })
  const count = comments.comments.length
  return (
    <View className="gap-(--density-20)">
      <View className="min-h-(--density-32) flex-row items-center justify-between gap-(--density-12)">
        <Text variant="h4">
          Comments
          {comments.status === "ready" ? (
            <Text tone="muted">{`  ${count}`}</Text>
          ) : null}
        </Text>
        {count > 1 ? (
          <ToggleGroup
            accessibilityLabel="Sort comments"
            size="sm"
            value={[comments.order]}
            onValueChange={([next]) => {
              if (next) comments.setOrder(next as VideoCommentOrder)
            }}
          >
            <ToggleGroupItem value="top">Top</ToggleGroupItem>
            <ToggleGroupItem value="newest">Newest</ToggleGroupItem>
          </ToggleGroup>
        ) : null}
      </View>
      <VideoCommentForm onComment={comments.add} />
      {comments.status === "loading" ? (
        <View
          aria-busy
          aria-label="Loading comments"
          className="flex-row gap-(--density-12)"
        >
          <Skeleton className="size-(--density-32) rounded-full" />
          <View className="flex-1 gap-(--density-8)">
            <Skeleton className="h-(--density-14) w-32" />
            <Skeleton className="h-(--density-14) w-3/4" />
          </View>
        </View>
      ) : null}
      {comments.status === "error" ? (
        <View className="flex-row items-center gap-(--density-12)">
          <Text tone="muted" className="shrink">
            The comments didn’t load.
          </Text>
          <Button variant="outline" size="sm" onPress={comments.reload}>
            Try again
          </Button>
        </View>
      ) : null}
      {comments.status === "ready" && count === 0 ? (
        <Text tone="muted">No comments yet. Say the first thing.</Text>
      ) : null}
      {comments.comments.map((comment) => (
        <VideoCommentRow
          key={comment.id}
          comment={comment}
          seconds={video.seconds}
          onSeek={onSeek}
          onDelete={() =>
            notifyVideo("Comment deleted", {
              label: "Undo",
              onPress: comments.remove(comment),
            })
          }
        />
      ))}
    </View>
  )
}

function VideoCommentRow({
  comment: { id, person, at, text, likes, isMine },
  seconds,
  onSeek,
  onDelete,
}: {
  comment: VideoComment
  seconds: number
  onSeek: (seconds: number) => void
  onDelete: () => void
}) {
  const { library, now, toggle } = useVideoContext()
  const isLiked = library.likedComments.includes(id)
  const count = likes + (isLiked ? 1 : 0)
  return (
    <View className="flex-row gap-(--density-12)">
      <PersonAvatar person={person} />
      <View className="min-w-0 flex-1 gap-(--density-4)">
        <View className="flex-row items-baseline gap-(--density-8)">
          <Text
            variant="sm"
            weight="medium"
            numberOfLines={1}
            className="min-w-0 shrink"
          >
            {person.name}
          </Text>
          <Text variant="sm" tone="muted" className="shrink-0">
            {formatAgo(at, now)}
          </Text>
        </View>
        <Text>
          {splitMoments(text, seconds).map((part, index) => {
            const { time } = part
            return time === undefined ? (
              part.text
            ) : (
              <Text
                key={index}
                weight="medium"
                tabular
                accessibilityRole="link"
                accessibilityLabel={`Play from ${part.text}`}
                suppressHighlighting
                className="text-primary-text"
                onPress={() => onSeek(time)}
              >
                {part.text}
              </Text>
            )
          })}
        </Text>
        <View className="relative -start-(--density-8) flex-row items-center gap-(--density-4)">
          <Button
            variant="ghost"
            size="xs"
            accessibilityState={{ selected: isLiked }}
            accessibilityLabel={`Like ${isMine ? "your" : `${person.name}’s`} comment, ${count} ${count === 1 ? "like" : "likes"}`}
            onPress={() => toggle("likedComments", id)}
          >
            <LikeIcon isLiked={isLiked} />
            {count > 0 ? formatCount(count) : null}
          </Button>
          {isMine ? (
            <Button
              variant="ghost"
              size="icon-xs"
              accessibilityLabel="Delete comment"
              onPress={onDelete}
            >
              <Trash2Icon />
            </Button>
          ) : null}
        </View>
      </View>
    </View>
  )
}

/** A comment. The clock adds the moment that's playing. */
function VideoCommentForm({
  onComment,
}: {
  onComment: (text: string) => void
}) {
  const { getTime } = useVideoContext()
  const [text, setText] = React.useState("")
  const comment = text.trim()
  return (
    <View className="flex-row items-start gap-(--density-12)">
      <PersonAvatar person={ME} />
      <InputGroup className="flex-1">
        <InputGroupTextarea
          accessibilityLabel="Comment"
          placeholder="Add a comment"
          numberOfLines={1}
          className="max-h-40 min-h-0"
          value={text}
          onChangeText={setText}
        />
        <InputGroupAddon align="inline-end" className="self-end">
          <InputGroupButton
            size="icon-xs"
            accessibilityLabel="Add the time it’s at"
            onPress={() => {
              const moment = formatVideoTime(getTime())
              setText((current) =>
                current && !/\s$/.test(current)
                  ? `${current} ${moment} `
                  : `${current}${moment} `
              )
            }}
          >
            <ClockIcon />
          </InputGroupButton>
          <InputGroupButton
            size="icon-xs"
            variant={comment ? "default" : "ghost"}
            accessibilityLabel="Send comment"
            disabled={!comment}
            onPress={() => {
              onComment(comment)
              setText("")
            }}
          >
            <ArrowUpIcon />
          </InputGroupButton>
        </InputGroupAddon>
      </InputGroup>
    </View>
  )
}
