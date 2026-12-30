"use client"

import * as React from "react"

import {
  notifyVideo,
  VideoIconButton,
} from "@/registry/bases/__base__/blocks/video-01/components/video-controls"
import { videoIcons } from "@/registry/bases/__base__/blocks/video-01/components/video-icons"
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
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@/registry/bases/__base__/ui/avatar"
import { Button } from "@/registry/bases/__base__/ui/button"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupTextarea,
} from "@/registry/bases/__base__/ui/input-group"
import { Skeleton } from "@/registry/bases/__base__/ui/skeleton"
import {
  ToggleGroup,
  ToggleGroupItem,
} from "@/registry/bases/__base__/ui/toggle-group"

function PersonAvatar({ person }: { person: VideoPerson }) {
  return (
    <Avatar>
      {person.image && <AvatarImage src={person.image} alt="" />}
      <AvatarFallback>
        {person.name
          .split(" ")
          .map((word) => word.slice(0, 1))
          .join("")}
      </AvatarFallback>
    </Avatar>
  )
}

/** Words, with every time in them as a way there. */
export function VideoMoments({
  text,
  seconds,
  onSeek,
}: {
  text: string
  seconds: number
  onSeek: (seconds: number) => void
}) {
  return splitMoments(text, seconds).map((part, index) =>
    part.time === undefined ? (
      part.text
    ) : (
      <button
        key={index}
        type="button"
        aria-label={`Play from ${part.text}`}
        className="rounded-(--radius-mark) font-medium text-primary-text tabular-nums outline-none hover:underline focus-visible:ring-1 focus-visible:ring-ring"
        onClick={() => onSeek(part.time ?? 0)}
      >
        {part.text}
      </button>
    )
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
    <section
      aria-labelledby="video-comments"
      className="flex flex-col gap-(--density-20)"
    >
      <div className="flex min-h-(--density-32) items-center justify-between gap-(--density-12)">
        <h2 id="video-comments" className="type-h4">
          Comments{" "}
          {comments.status === "ready" && (
            <span className="font-normal text-muted-foreground tabular-nums">
              {count}
            </span>
          )}
        </h2>
        {count > 1 && (
          <ToggleGroup
            aria-label="Sort comments"
            size="sm"
            value={[comments.order]}
            onValueChange={([next]) =>
              next && comments.setOrder(next as VideoCommentOrder)
            }
          >
            <ToggleGroupItem value="top">Top</ToggleGroupItem>
            <ToggleGroupItem value="newest">Newest</ToggleGroupItem>
          </ToggleGroup>
        )}
      </div>
      <VideoCommentForm onComment={comments.add} />
      {comments.status === "loading" && (
        <div
          role="status"
          aria-label="Loading comments"
          className="flex gap-(--density-12)"
        >
          <Skeleton className="size-(--density-32) shrink-0 rounded-full" />
          <div className="flex flex-1 flex-col gap-(--density-8)">
            <Skeleton className="h-(--density-14) w-32" />
            <Skeleton className="h-(--density-14) w-3/4" />
          </div>
        </div>
      )}
      {comments.status === "error" && (
        <div className="flex items-center gap-(--density-12)">
          <p className="type-base text-muted-foreground">
            The comments didn’t load.
          </p>
          <Button variant="outline" size="sm" onClick={comments.reload}>
            Try again
          </Button>
        </div>
      )}
      {comments.status === "ready" && count === 0 && (
        <p className="type-base text-muted-foreground">
          No comments yet. Say the first thing.
        </p>
      )}
      {count > 0 && (
        <ol className="flex flex-col gap-(--density-20)">
          {comments.comments.map((comment) => (
            <VideoCommentRow
              key={comment.id}
              comment={comment}
              seconds={video.seconds}
              onSeek={onSeek}
              onDelete={() =>
                notifyVideo("Comment deleted", {
                  label: "Undo",
                  onSelect: comments.remove(comment),
                })
              }
            />
          ))}
        </ol>
      )}
    </section>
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
    <li className="flex gap-(--density-12)">
      <PersonAvatar person={person} />
      <div className="flex min-w-0 flex-1 flex-col gap-(--density-4)">
        <p className="flex items-baseline gap-(--density-8) type-sm">
          <span className="truncate font-medium">{person.name}</span>
          <time
            dateTime={new Date(at).toISOString()}
            className="whitespace-nowrap text-muted-foreground"
          >
            {formatAgo(at, now)}
          </time>
        </p>
        <p className="type-base leading-normal wrap-break-word whitespace-pre-wrap">
          <VideoMoments text={text} seconds={seconds} onSeek={onSeek} />
        </p>
        <div className="-ms-(--density-8) flex items-center gap-(--density-4)">
          <Button
            variant="ghost"
            size="xs"
            aria-pressed={isLiked}
            aria-label={`Like ${isMine ? "your" : `${person.name}’s`} comment, ${count} ${count === 1 ? "like" : "likes"}`}
            className="text-muted-foreground tabular-nums aria-pressed:bg-transparent aria-pressed:text-foreground aria-pressed:[&_svg]:fill-current"
            onClick={() => toggle("likedComments", id)}
          >
            {videoIcons.liked}
            {count > 0 && formatCount(count)}
          </Button>
          {isMine && (
            <VideoIconButton
              label="Delete comment"
              size="icon-xs"
              className="text-muted-foreground"
              onClick={onDelete}
            >
              {videoIcons.trash}
            </VideoIconButton>
          )}
        </div>
      </div>
    </li>
  )
}

/** A comment, sent with Enter. The clock adds the moment that's playing. */
function VideoCommentForm({
  onComment,
}: {
  onComment: (text: string) => void
}) {
  const { getTime } = useVideoContext()
  const [text, setText] = React.useState("")
  const ref = React.useRef<HTMLTextAreaElement>(null)
  function send() {
    if (!text.trim()) return
    onComment(text.trim())
    setText("")
  }
  return (
    <form
      className="flex items-start gap-(--density-12)"
      onSubmit={(event) => {
        event.preventDefault()
        send()
      }}
    >
      <PersonAvatar person={ME} />
      <InputGroup className="flex-1">
        <InputGroupTextarea
          ref={ref}
          aria-label="Comment"
          placeholder="Add a comment"
          rows={1}
          className="field-sizing-content max-h-40 min-h-0"
          value={text}
          onChange={(event) => setText(event.target.value)}
          onKeyDown={(event) => {
            if (
              event.key !== "Enter" ||
              event.shiftKey ||
              event.nativeEvent.isComposing
            )
              return
            event.preventDefault()
            send()
          }}
        />
        <InputGroupAddon align="inline-end" className="self-end">
          <InputGroupButton
            type="button"
            size="icon-xs"
            aria-label="Add the time it’s at"
            onClick={() => {
              const moment = formatVideoTime(getTime())
              setText((current) =>
                current && !/\s$/.test(current)
                  ? `${current} ${moment} `
                  : `${current}${moment} `
              )
              ref.current?.focus()
            }}
          >
            {videoIcons.later}
          </InputGroupButton>
          <InputGroupButton
            type="submit"
            size="icon-xs"
            variant={text.trim() ? "default" : "ghost"}
            aria-label="Send comment"
          >
            {videoIcons.send}
          </InputGroupButton>
        </InputGroupAddon>
      </InputGroup>
    </form>
  )
}
