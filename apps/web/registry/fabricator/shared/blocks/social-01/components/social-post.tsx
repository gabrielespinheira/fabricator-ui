"use client"

import * as React from "react"
import { cn } from "cn"

import {
  SocialAvatar,
  SocialCount,
  SocialIconButton,
  SocialPersonLink,
} from "@/registry/bases/__base__/blocks/social-01/components/social-controls"
import { socialIcons } from "@/registry/bases/__base__/blocks/social-01/components/social-icons"
import { SocialPollView } from "@/registry/bases/__base__/blocks/social-01/components/social-poll"
import { useSocialContext } from "@/registry/bases/__base__/blocks/social-01/hooks/use-social"
import { getPostLink } from "@/registry/bases/__base__/blocks/social-01/lib/social-api"
import {
  formatAgo,
  formatCount,
  type SocialMedia,
  type SocialPost,
  splitPostText,
} from "@/registry/bases/__base__/blocks/social-01/lib/social-model"
import { Button } from "@/registry/bases/__base__/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/registry/bases/__base__/ui/dropdown-menu"
import {
  MediaGrid,
  MediaGridItem,
} from "@/registry/bases/__base__/ui/media-grid"
import { VideoPlayer } from "@/registry/bases/__base__/ui/video-player"

const LINK =
  "rounded-(--radius-mark) text-primary-text outline-none hover:underline focus-visible:ring-1 focus-visible:ring-ring"

/** The words, with tags that search and names that open. */
export function SocialPostText({ text }: { text: string }) {
  const { findPerson, open } = useSocialContext()
  return splitPostText(text).map((part, index) => {
    if (part.kind === "link")
      return (
        <a
          key={index}
          href={part.text}
          target="_blank"
          rel="noreferrer"
          className={cn(LINK, "break-all")}
        >
          {part.text.replace(/^https?:\/\//, "")}
        </a>
      )
    const person =
      part.kind === "mention" ? findPerson(part.text.slice(1)) : undefined
    if (part.kind === "tag" || person)
      return (
        <button
          key={index}
          type="button"
          className={LINK}
          onClick={() =>
            open(
              person
                ? { kind: "profile", id: person.id }
                : { kind: "explore", query: part.text }
            )
          }
        >
          {part.text}
        </button>
      )
    return <React.Fragment key={index}>{part.text}</React.Fragment>
  })
}

/** Pictures open full screen. A video on its own plays where it is. */
function SocialPostMedia({ media }: { media: readonly SocialMedia[] }) {
  const [first] = media
  if (media.length === 1 && first?.kind === "video")
    return (
      <VideoPlayer
        variant="compact"
        src={first.src}
        poster={first.poster}
        title={first.alt}
        preload="none"
        className="w-full"
      />
    )
  return (
    <MediaGrid maxHeight={480}>
      {media.map(({ id, kind, src, poster, alt, width, height, duration }) => (
        <MediaGridItem
          key={id}
          file={{
            name: alt,
            src,
            type: kind === "video" ? "video/mp4" : "image/jpeg",
            thumbnail: poster,
          }}
          alt={alt}
          width={width}
          height={height}
          duration={duration}
        />
      ))}
    </MediaGrid>
  )
}

/** The post another one is about. */
export function SocialQuote({ post }: { post: SocialPost | undefined }) {
  const { getPerson, now, open } = useSocialContext()
  if (!post)
    return (
      <p className="rounded-(--radius-surface) border px-(--density-14) py-(--density-12) type-sm text-muted-foreground">
        This post was deleted.
      </p>
    )
  const author = getPerson(post.authorId)
  return (
    <button
      type="button"
      aria-label={`Post by ${author?.name}: ${post.text}`}
      className="flex w-full flex-col gap-(--density-4) rounded-(--radius-surface) border px-(--density-14) py-(--density-12) text-start transition-colors duration-feedback outline-none hover:bg-hover focus-visible:ring-1 focus-visible:ring-ring"
      onClick={() => open({ kind: "post", id: post.id })}
    >
      <span className="flex w-full min-w-0 items-center gap-(--density-6) type-sm">
        <SocialAvatar person={author} size="sm" />
        <span className="truncate font-medium">{author?.name}</span>
        <span className="shrink-0 text-muted-foreground">
          {formatAgo(post.at, now)}
        </span>
      </span>
      <span className="line-clamp-4 type-base wrap-break-word whitespace-pre-line">
        {post.text}
      </span>
    </button>
  )
}

/** Everything under a post's words. */
export function SocialPostBody({ post }: { post: SocialPost }) {
  const { getPost } = useSocialContext()
  return (
    <>
      {post.media && <SocialPostMedia media={post.media} />}
      {post.poll && <SocialPollView postId={post.id} poll={post.poll} />}
      {post.quoteOf && <SocialQuote post={getPost(post.quoteOf)} />}
    </>
  )
}

const ACTION =
  "text-muted-foreground tabular-nums aria-pressed:bg-transparent aria-pressed:hover:bg-hover"

/** Answer, repost, like, save and share, with their counts. */
export function SocialPostActions({
  post,
  className,
}: {
  post: SocialPost
  className?: string
}) {
  const { compose, library, notify, toggle } = useSocialContext()
  const isLiked = library.liked.includes(post.id)
  const isReposted = library.reposted.includes(post.id)
  const isSaved = library.saved.includes(post.id)
  const likes = post.likes + (isLiked ? 1 : 0)
  const reposts = post.reposts + (isReposted ? 1 : 0)
  return (
    <div
      className={cn(
        "-ms-(--density-8) -me-(--density-8) flex items-center justify-between",
        className
      )}
    >
      <Button
        variant="ghost"
        size="sm"
        aria-label={`Reply, ${post.replies} so far`}
        className={ACTION}
        onClick={() => compose({ replyTo: post.id })}
      >
        {socialIcons.reply}
        {post.replies > 0 && <SocialCount value={post.replies} />}
      </Button>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              variant="ghost"
              size="sm"
              aria-label={`Repost, ${formatCount(reposts)} so far`}
              data-on={isReposted ? "" : undefined}
              className={cn(ACTION, "data-on:text-success-text")}
            />
          }
        >
          {socialIcons.repost}
          {reposts > 0 && <SocialCount value={reposts} />}
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start">
          <DropdownMenuGroup>
            <DropdownMenuItem onClick={() => toggle("reposted", post.id)}>
              {socialIcons.repost}
              {isReposted ? "Undo repost" : "Repost"}
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => compose({ quoteOf: post.id })}>
              {socialIcons.write}
              Quote
            </DropdownMenuItem>
          </DropdownMenuGroup>
        </DropdownMenuContent>
      </DropdownMenu>
      <Button
        variant="ghost"
        size="sm"
        aria-pressed={isLiked}
        aria-label={`Like, ${formatCount(likes)} so far`}
        className={cn(
          ACTION,
          "aria-pressed:text-destructive-text aria-pressed:[&_svg]:fill-current"
        )}
        onClick={() => toggle("liked", post.id)}
      >
        {socialIcons.like}
        {likes > 0 && <SocialCount value={likes} />}
      </Button>
      {post.views > 0 && (
        <span
          role="img"
          aria-label={`${post.views.toLocaleString("en-US")} views`}
          className="flex items-center gap-(--density-6) px-(--density-8) type-sm font-medium text-muted-foreground max-[22rem]:hidden [&_svg]:size-(--density-icon-16)"
        >
          {socialIcons.views}
          <SocialCount value={post.views} />
        </span>
      )}
      <div className="flex">
        <SocialIconButton
          label={isSaved ? "Saved" : "Save"}
          isPressed={isSaved}
          className={cn(
            ACTION,
            "aria-pressed:text-primary-text aria-pressed:[&_svg]:fill-current"
          )}
          onClick={() => toggle("saved", post.id)}
        >
          {socialIcons.saved}
        </SocialIconButton>
        <SocialIconButton
          label="Copy link"
          className={ACTION}
          onClick={() =>
            navigator.clipboard.writeText(getPostLink(post.id)).then(
              () => notify("Link copied"),
              () => notify("Couldn’t copy the link")
            )
          }
        >
          {socialIcons.share}
        </SocialIconButton>
      </div>
    </div>
  )
}

export function SocialPostMenu({
  post,
  className,
}: {
  post: SocialPost
  className?: string
}) {
  const { getPerson, library, meId, mute, notify, remove, toggle } =
    useSocialContext()
  const author = getPerson(post.authorId)
  const isFollowing = library.following.includes(post.authorId)
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="ghost"
            size="icon-xs"
            aria-label={`More for the post by ${author?.name}`}
            className={cn("text-muted-foreground", className)}
          />
        }
      >
        {socialIcons.more}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuGroup>
          <DropdownMenuItem
            onClick={() =>
              navigator.clipboard.writeText(post.text).then(
                () => notify("Text copied"),
                () => notify("Couldn’t copy the text")
              )
            }
          >
            {socialIcons.copy}
            Copy text
          </DropdownMenuItem>
          {post.authorId !== meId && (
            <DropdownMenuItem
              onClick={() => toggle("following", post.authorId)}
            >
              {socialIcons.follow}
              {isFollowing ? "Unfollow" : "Follow"} @{author?.handle}
            </DropdownMenuItem>
          )}
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          {post.authorId === meId ? (
            <DropdownMenuItem
              variant="destructive"
              onClick={() => remove(post)}
            >
              {socialIcons.trash}
              Delete
            </DropdownMenuItem>
          ) : (
            <DropdownMenuItem onClick={() => mute(post.authorId)}>
              {socialIcons.mute}
              Mute @{author?.handle}
            </DropdownMenuItem>
          )}
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

const CONTROLS =
  "a, button, input, textarea, video, [role=button], [role=slider], [data-slot=attachment], [data-slot=video-player]"

/** Whether a press landed on the post itself and not on something in it. */
function isOnPost(event: React.MouseEvent<HTMLElement>) {
  const { currentTarget, target } = event
  if (!(target instanceof Element) || !currentTarget.contains(target))
    return false
  const control = target.closest(CONTROLS)
  if (control && currentTarget.contains(control)) return false
  // Someone selecting the words wants the words.
  return !window.getSelection()?.toString()
}

/** One post in a feed. All of it opens the post. */
export function SocialPostRow({
  post,
  hasLine = false,
  className,
  ...props
}: Omit<React.ComponentProps<"article">, "children"> & {
  post: SocialPost
  /** Joins it to the one under it, as part of one conversation. */
  hasLine?: boolean
}) {
  const { getPerson, getPost, now, open } = useSocialContext()
  const id = React.useId()
  const author = getPerson(post.authorId)
  const answered = post.replyTo ? getPost(post.replyTo) : undefined
  const isReplyInFeed = !hasLine && answered && props["aria-posinset"]
  const show = () => open({ kind: "post", id: post.id })
  return (
    <article
      tabIndex={0}
      aria-labelledby={`${id}-author`}
      aria-describedby={`${id}-text`}
      data-post={post.id}
      {...props}
      className={cn(
        "grid scroll-mt-(--density-8) grid-cols-[auto_minmax(0,1fr)] gap-x-(--density-12) px-(--density-16) pt-(--density-16) pb-(--density-8) transition-colors duration-feedback outline-none hover:cursor-pointer hover:bg-hover/50 focus-visible:ring-1 focus-visible:ring-ring focus-visible:ring-inset",
        className
      )}
      onClick={(event) => {
        if (isOnPost(event)) show()
      }}
      onKeyDown={(event) => {
        if (event.key !== "Enter" || event.target !== event.currentTarget)
          return
        event.preventDefault()
        show()
      }}
    >
      {post.repostedBy && (
        <p className="col-start-2 flex items-center gap-(--density-6) pb-(--density-4) type-sm text-muted-foreground [&_svg]:size-(--density-icon-14)">
          {socialIcons.repost}
          <span className="truncate">
            {getPerson(post.repostedBy)?.name} reposted
          </span>
        </p>
      )}
      <div className="col-start-1 flex flex-col items-center gap-(--density-8)">
        <SocialPersonLink
          person={author}
          tabIndex={-1}
          className="rounded-full outline-none focus-visible:ring-1 focus-visible:ring-ring"
        >
          <span className="sr-only">{author?.name}</span>
          <SocialAvatar person={author} aria-hidden />
        </SocialPersonLink>
        {hasLine && (
          <span
            aria-hidden
            className="-mb-(--density-20) w-px flex-1 bg-border"
          />
        )}
      </div>
      <div className="flex min-w-0 flex-col gap-(--density-10)">
        <div className="flex flex-col gap-(--density-2)">
          <div className="flex min-w-0 items-center gap-(--density-6) type-base">
            <SocialPersonLink
              person={author}
              id={`${id}-author`}
              className="relative min-w-0 rounded-(--radius-mark) font-medium outline-none after:absolute after:inset-x-0 after:-inset-y-1 hover:underline focus-visible:ring-1 focus-visible:ring-ring"
            >
              <span className="block truncate">{author?.name}</span>
            </SocialPersonLink>
            <span className="min-w-0 shrink-9999 truncate text-muted-foreground">
              @{author?.handle}
            </span>
            <span aria-hidden className="text-muted-foreground">
              ·
            </span>
            <button
              type="button"
              aria-label={`Open the post, ${formatAgo(post.at, now)}`}
              className="relative shrink-0 rounded-(--radius-mark) text-muted-foreground outline-none after:absolute after:-inset-x-2 after:-inset-y-1 hover:underline focus-visible:ring-1 focus-visible:ring-ring"
              onClick={show}
            >
              <time dateTime={new Date(post.at).toISOString()}>
                {formatAgo(post.at, now)}
              </time>
            </button>
            <SocialPostMenu post={post} className="-my-1 ms-auto shrink-0" />
          </div>
          {isReplyInFeed && (
            <p className="type-sm text-muted-foreground">
              Replying to @{getPerson(answered.authorId)?.handle}
            </p>
          )}
          <p
            id={`${id}-text`}
            className="type-base leading-normal wrap-break-word whitespace-pre-line"
          >
            <SocialPostText text={post.text} />
          </p>
        </div>
        <SocialPostBody post={post} />
        <SocialPostActions post={post} />
      </div>
    </article>
  )
}
