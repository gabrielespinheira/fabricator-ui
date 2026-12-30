import * as React from "react"
import {
  BellOffIcon,
  BookmarkIcon,
  ChartColumnIcon,
  CopyIcon,
  EllipsisIcon,
  HeartIcon,
  MessageCircleIcon,
  RepeatIcon,
  ShareIcon,
  SquarePenIcon,
  Trash2Icon,
  UserCheckIcon,
} from "@fabricator-ui/icons-react-native"
import { cn } from "cn"
import * as Clipboard from "expo-clipboard"
import { Linking, Pressable, Share, View } from "react-native"
import { useResolveClassNames } from "uniwind"

import { useSocialContext } from "@/registry/bases/__base__/blocks/social-01/hooks/use-social"
import { getPostLink } from "@/registry/bases/__base__/blocks/social-01/lib/social-api"
import {
  formatAgo,
  formatCount,
  type SocialMedia,
  type SocialPost,
  splitPostText,
} from "@/registry/bases/__base__/blocks/social-01/lib/social-model"
import {
  getMediaUrl,
  SocialAvatar,
  SocialCount,
  SocialPersonLink,
  toMediaFile,
} from "@/registry/native/blocks/social-01/components/social-controls"
import { SocialPollView } from "@/registry/native/blocks/social-01/components/social-poll"
import { useAppShell } from "@/registry/native/ui/app-shell"
import { Button } from "@/registry/native/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/registry/native/ui/dropdown-menu"
import { MediaGrid, MediaGridItem } from "@/registry/native/ui/media-grid"
import { Text, TextStyle } from "@/registry/native/ui/text"
import { VideoPlayer } from "@/registry/native/ui/video-player"

/** The words, with tags that search and names that open. */
export function SocialPostText({
  text,
  ...props
}: Omit<React.ComponentProps<typeof Text>, "children"> & { text: string }) {
  const { findPerson, open } = useSocialContext()
  return (
    <Text className="leading-normal" {...props}>
      {splitPostText(text).map((part, index) => {
        const person =
          part.kind === "mention" ? findPerson(part.text.slice(1)) : undefined
        if (part.kind === "text" || (part.kind === "mention" && !person))
          return part.text
        return (
          <Text
            key={index}
            variant={props.variant}
            accessibilityRole="link"
            suppressHighlighting
            className="text-primary-text"
            onPress={() => {
              if (part.kind === "link") void Linking.openURL(part.text)
              else if (person) open({ kind: "profile", id: person.id })
              else open({ kind: "explore", query: part.text })
            }}
          >
            {part.text.replace(/^https?:\/\//, "")}
          </Text>
        )
      })}
    </Text>
  )
}

/** Pictures open full screen. A video on its own plays where it is. */
function SocialPostMedia({ media }: { media: readonly SocialMedia[] }) {
  const [first] = media
  if (media.length === 1 && first?.kind === "video")
    return (
      <VideoPlayer
        variant="compact"
        src={getMediaUrl(first.src)}
        poster={first.poster && getMediaUrl(first.poster)}
        accessibilityLabel={first.alt}
        className="w-full"
      />
    )
  return (
    <MediaGrid maxHeight={420}>
      {media.map((entry) => (
        <MediaGridItem
          key={entry.id}
          file={toMediaFile(entry)}
          alt={entry.alt}
          width={entry.width}
          height={entry.height}
          duration={entry.duration}
        />
      ))}
    </MediaGrid>
  )
}

/** The post another one is about. */
export function SocialQuote({ post }: { post: SocialPost | undefined }) {
  const { getPerson, now, open } = useSocialContext()
  const frame =
    "gap-(--density-4) rounded-(--radius-surface) border border-border px-(--density-14) py-(--density-12)"
  if (!post)
    return (
      <View className={frame}>
        <Text variant="sm" tone="muted">
          This post was deleted.
        </Text>
      </View>
    )
  const author = getPerson(post.authorId)
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Post by ${author?.name}: ${post.text}`}
      className={cn(frame, "active:bg-hover")}
      onPress={() => open({ kind: "post", id: post.id })}
    >
      <View className="flex-row items-center gap-(--density-6)">
        <SocialAvatar person={author} size="sm" />
        <Text variant="sm" weight="medium" lines={1} className="shrink">
          {author?.name}
        </Text>
        <Text variant="sm" tone="muted">
          {formatAgo(post.at, now)}
        </Text>
      </View>
      <Text lines={4}>{post.text}</Text>
    </Pressable>
  )
}

/** Everything under a post's words. */
export function SocialPostBody({ post }: { post: SocialPost }) {
  const { getPost } = useSocialContext()
  return (
    <>
      {post.media ? <SocialPostMedia media={post.media} /> : null}
      {post.poll ? <SocialPollView postId={post.id} poll={post.poll} /> : null}
      {post.quoteOf ? <SocialQuote post={getPost(post.quoteOf)} /> : null}
    </>
  )
}

const ON = {
  like: "text-destructive-text",
  repost: "text-success-text",
  save: "text-primary-text",
}

/** One of a post's buttons, with how many people pressed it. */
function PostAction({
  icon: Icon,
  count = 0,
  on,
  isFilled = false,
  ...props
}: Omit<React.ComponentProps<typeof Button>, "children"> & {
  icon: typeof HeartIcon
  count?: number
  /** Its colour once it's pressed. */
  on?: keyof typeof ON
  isFilled?: boolean
}) {
  const tone = on ? ON[on] : "text-muted-foreground"
  const { color } = useResolveClassNames(tone)
  return (
    <Button
      variant="ghost"
      size="sm"
      hitSlop={6}
      className="shrink-0 px-(--density-8)"
      {...props}
    >
      <TextStyle className={tone}>
        <Icon
          fill={isFilled && on && typeof color === "string" ? color : "none"}
        />
        {count > 0 ? <SocialCount value={count} className={tone} /> : null}
      </TextStyle>
    </Button>
  )
}

/** The narrowest app with room for a post's views among its buttons. */
const VIEWS_FROM = 400

/** Answer, repost, like, save and share, with their counts. */
export function SocialPostActions({ post }: { post: SocialPost }) {
  const { compose, library, notify, toggle } = useSocialContext()
  const { width } = useAppShell()
  const isLiked = library.liked.includes(post.id)
  const isReposted = library.reposted.includes(post.id)
  const isSaved = library.saved.includes(post.id)
  const likes = post.likes + (isLiked ? 1 : 0)
  const reposts = post.reposts + (isReposted ? 1 : 0)
  return (
    <View className="-mx-(--density-8) flex-row items-center justify-between">
      <PostAction
        icon={MessageCircleIcon}
        count={post.replies}
        accessibilityLabel={`Reply, ${post.replies} so far`}
        onPress={() => compose({ replyTo: post.id })}
      />
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <PostAction
              icon={RepeatIcon}
              count={reposts}
              on={isReposted ? "repost" : undefined}
              accessibilityLabel={`Repost, ${formatCount(reposts)} so far`}
            />
          }
        />
        <DropdownMenuContent align="start" className="min-w-40">
          <DropdownMenuGroup>
            <DropdownMenuItem onPress={() => toggle("reposted", post.id)}>
              <RepeatIcon />
              {isReposted ? "Undo repost" : "Repost"}
            </DropdownMenuItem>
            <DropdownMenuItem onPress={() => compose({ quoteOf: post.id })}>
              <SquarePenIcon />
              Quote
            </DropdownMenuItem>
          </DropdownMenuGroup>
        </DropdownMenuContent>
      </DropdownMenu>
      <PostAction
        icon={HeartIcon}
        count={likes}
        on={isLiked ? "like" : undefined}
        isFilled
        accessibilityState={{ selected: isLiked }}
        accessibilityLabel={`Like, ${formatCount(likes)} so far`}
        onPress={() => toggle("liked", post.id)}
      />
      {width >= VIEWS_FROM && post.views > 0 ? (
        <View
          accessible
          accessibilityLabel={`${formatCount(post.views)} views`}
          className="flex-row items-center gap-(--density-6) px-(--density-8)"
        >
          <TextStyle className="text-muted-foreground">
            <ChartColumnIcon size={16} />
            <SocialCount value={post.views} variant="sm" weight="medium" />
          </TextStyle>
        </View>
      ) : null}
      <View className="flex-row">
        <PostAction
          icon={BookmarkIcon}
          on={isSaved ? "save" : undefined}
          isFilled
          accessibilityState={{ selected: isSaved }}
          accessibilityLabel={isSaved ? "Saved" : "Save"}
          onPress={() => toggle("saved", post.id)}
        />
        <PostAction
          icon={ShareIcon}
          accessibilityLabel="Share"
          onPress={() => {
            // The system's own sheet, which copies the link too.
            Share.share({ message: getPostLink(post.id) }).catch(() =>
              notify("Couldn’t share the link")
            )
          }}
        />
      </View>
    </View>
  )
}

export function SocialPostMenu({ post }: { post: SocialPost }) {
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
            hitSlop={12}
            accessibilityLabel={`More for the post by ${author?.name}`}
          >
            <TextStyle className="text-muted-foreground">
              <EllipsisIcon />
            </TextStyle>
          </Button>
        }
      />
      <DropdownMenuContent align="end" className="min-w-52">
        <DropdownMenuGroup>
          <DropdownMenuItem
            onPress={() => {
              Clipboard.setStringAsync(post.text).then(
                () => notify("Text copied"),
                () => notify("Couldn’t copy the text")
              )
            }}
          >
            <CopyIcon />
            Copy text
          </DropdownMenuItem>
          {post.authorId === meId ? null : (
            <DropdownMenuItem
              onPress={() => toggle("following", post.authorId)}
            >
              <UserCheckIcon />
              {`${isFollowing ? "Unfollow" : "Follow"} @${author?.handle}`}
            </DropdownMenuItem>
          )}
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          {post.authorId === meId ? (
            <DropdownMenuItem
              variant="destructive"
              onPress={() => remove(post)}
            >
              <Trash2Icon />
              Delete
            </DropdownMenuItem>
          ) : (
            <DropdownMenuItem onPress={() => mute(post.authorId)}>
              <BellOffIcon />
              {`Mute @${author?.handle}`}
            </DropdownMenuItem>
          )}
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

/** One post in a feed. All of it opens the post. */
export function SocialPostRow({
  post,
  hasLine = false,
}: {
  post: SocialPost
  /** Joins it to the one under it, as part of one conversation. */
  hasLine?: boolean
}) {
  const { getPerson, getPost, now, open } = useSocialContext()
  const author = getPerson(post.authorId)
  const answered = post.replyTo ? getPost(post.replyTo) : undefined
  const show = () => open({ kind: "post", id: post.id })
  return (
    <Pressable
      // Not one element to VoiceOver: what's in it stays reachable, and the
      // time opens the post.
      accessible={false}
      onPress={show}
      className="px-(--density-16) pt-(--density-16) pb-(--density-8) active:bg-hover/50"
    >
      {post.repostedBy ? (
        <View className="ms-(--density-32) flex-row items-center gap-(--density-6) ps-(--density-12) pb-(--density-4)">
          <TextStyle className="text-muted-foreground">
            <RepeatIcon size={14} />
            <Text variant="sm" lines={1}>
              {`${getPerson(post.repostedBy)?.name} reposted`}
            </Text>
          </TextStyle>
        </View>
      ) : null}
      <View className="flex-row gap-(--density-12)">
        <View className="items-center gap-(--density-8)">
          <SocialPersonLink person={author} hitSlop={6}>
            <SocialAvatar person={author} />
          </SocialPersonLink>
          {hasLine ? (
            <View className="-mb-(--density-20) w-px flex-1 bg-border" />
          ) : null}
        </View>
        <View className="min-w-0 flex-1 gap-(--density-10)">
          <View className="gap-(--density-2)">
            <View className="flex-row items-center gap-(--density-6)">
              <SocialPersonLink person={author} hitSlop={6} className="shrink">
                <Text weight="medium" lines={1}>
                  {author?.name}
                </Text>
              </SocialPersonLink>
              <Text tone="muted" lines={1} className="min-w-0 shrink-9999">
                @{author?.handle}
              </Text>
              <Text tone="muted" aria-hidden>
                ·
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Open the post, ${formatAgo(post.at, now)}`}
                hitSlop={6}
                onPress={show}
              >
                <Text tone="muted">{formatAgo(post.at, now)}</Text>
              </Pressable>
              <View className="ms-auto">
                <SocialPostMenu post={post} />
              </View>
            </View>
            {!hasLine && answered ? (
              <Text variant="sm" tone="muted" lines={1}>
                {`Replying to @${getPerson(answered.authorId)?.handle}`}
              </Text>
            ) : null}
            <SocialPostText text={post.text} />
          </View>
          <SocialPostBody post={post} />
          <SocialPostActions post={post} />
        </View>
      </View>
    </Pressable>
  )
}
