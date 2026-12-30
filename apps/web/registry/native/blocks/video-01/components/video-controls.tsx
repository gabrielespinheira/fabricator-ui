import * as React from "react"
import {
  ClockIcon,
  EllipsisIcon,
  ShareIcon,
  ThumbsUpIcon,
  Trash2Icon,
  TvIcon,
} from "@fabricator-ui/icons-react-native"
import { cn } from "cn"
import { Image, Share, View } from "react-native"
import { useResolveClassNames } from "uniwind"

import { useVideoContext } from "@/registry/bases/__base__/blocks/video-01/hooks/use-video"
import { getShareLink } from "@/registry/bases/__base__/blocks/video-01/lib/video-api"
import {
  type VideoChannel,
  type VideoItem,
} from "@/registry/bases/__base__/blocks/video-01/lib/video-model"
import { useAppShell } from "@/registry/native/ui/app-shell"
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@/registry/native/ui/avatar"
import { Button } from "@/registry/native/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/registry/native/ui/dropdown-menu"
import { toast } from "@/registry/native/ui/sonner"
import { Text } from "@/registry/native/ui/text"

/** Where the sample's videos are. Put your own site's address here. */
const MEDIA_ORIGIN = "https://fabricator.sharphaw.com"

/** A file's whole address: an app has no page for `/media/…` to start at. */
export function getMediaUrl(path: string) {
  return path.startsWith("/") ? `${MEDIA_ORIGIN}${path}` : path
}

/** What both players need of a video, with addresses an app can load. */
export function getSource({ src, poster, tracks }: VideoItem) {
  return {
    src: getMediaUrl(src),
    poster: getMediaUrl(poster),
    tracks: tracks?.map((track) => ({ ...track, src: getMediaUrl(track.src) })),
  }
}

/** A short report of what just happened, with a way back. */
export function notifyVideo(
  message: string,
  action?: { label: string; onPress: () => void }
) {
  toast(message, action && { action })
}

/** A phone's controls take a thumb's target. */
export function useIconSize() {
  const { size } = useAppShell()
  return size === "phone" ? "icon" : "icon-sm"
}

/** A like's thumb, filled once it's given. */
export function LikeIcon({
  isLiked,
  color,
}: {
  isLiked: boolean
  /** The theme's own, unless it's on a picture. */
  color?: string
}) {
  const theme = useResolveClassNames("text-foreground").color
  const fill = color ?? (typeof theme === "string" ? theme : undefined)
  return <ThumbsUpIcon color={color} fill={isLiked ? fill : "none"} />
}

/** A picture that fills its frame, over the muted fill until it loads. */
export function VideoImage({
  src,
  className,
}: {
  src: string
  className?: string
}) {
  return (
    <Image
      source={{ uri: getMediaUrl(src) }}
      alt=""
      resizeMode="cover"
      className={cn("absolute inset-0 size-full", className)}
    />
  )
}

export function VideoChannelAvatar({
  channel,
  ...props
}: Omit<React.ComponentProps<typeof Avatar>, "children"> & {
  channel: VideoChannel
}) {
  return (
    <Avatar {...props}>
      <AvatarImage source={{ uri: getMediaUrl(channel.image) }} alt="" />
      <AvatarFallback>{channel.name.slice(0, 1)}</AvatarFallback>
    </Avatar>
  )
}

export function VideoSubscribeButton({
  channel,
  className,
  size = "sm",
  isOnPicture = false,
}: {
  channel: VideoChannel
  className?: string
  size?: "sm" | "default"
  isOnPicture?: boolean
}) {
  const { library, toggle } = useVideoContext()
  const isSubscribed = library.subscriptions.includes(channel.id)
  return (
    <Button
      size={size}
      variant={isSubscribed ? "outline" : "default"}
      className={cn(
        isOnPicture && isSubscribed && "border-white/40 bg-black/25 text-white",
        className
      )}
      accessibilityState={{ selected: isSubscribed }}
      accessibilityLabel={`${isSubscribed ? "Subscribed" : "Subscribe"} to ${channel.name}`}
      onPress={() => {
        toggle("subscriptions", channel.id)
        if (isSubscribed)
          notifyVideo(`Unsubscribed from ${channel.name}`, {
            label: "Undo",
            onPress: () => toggle("subscriptions", channel.id),
          })
      }}
    >
      {isOnPicture && isSubscribed ? (
        <Text weight="medium" className="text-white">
          Subscribed
        </Text>
      ) : isSubscribed ? (
        "Subscribed"
      ) : (
        "Subscribe"
      )}
    </Button>
  )
}

/** Likes, Watch later and Share, wherever a video is shown. */
export function useVideoActions(video: VideoItem) {
  const { library, toggle } = useVideoContext()
  const isLiked = library.liked.includes(video.id)
  const isSaved = library.later.includes(video.id)
  return {
    isLiked,
    likes: video.likes + (isLiked ? 1 : 0),
    like: () => toggle("liked", video.id),
    isSaved,
    save: () => {
      toggle("later", video.id)
      notifyVideo(
        isSaved ? "Removed from Watch later" : "Saved to Watch later",
        {
          label: "Undo",
          onPress: () => toggle("later", video.id),
        }
      )
    },
    /** The system's share sheet, with a link to the moment it's at. */
    share: async (seconds = 0) => {
      try {
        await Share.share({
          title: video.title,
          message: getShareLink(video.id, seconds),
        })
      } catch {
        notifyVideo("Couldn’t share the link.")
      }
    },
  }
}

export function VideoMenu({
  video,
  onRemove,
}: {
  video: VideoItem
  /** Takes it out of the list it's in. */
  onRemove?: { label: string; onPress: () => void }
}) {
  const { getChannel, open } = useVideoContext()
  const { isSaved, save, share } = useVideoActions(video)
  const channel = getChannel(video.channelId)
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size={useIconSize()}
          accessibilityLabel={`More for ${video.title}`}
          className="relative -end-(--density-8) -top-(--density-6) shrink-0"
        >
          <EllipsisIcon />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-52">
        <DropdownMenuGroup>
          <DropdownMenuItem onPress={save}>
            <ClockIcon />
            {isSaved ? "Remove from Watch later" : "Save to Watch later"}
          </DropdownMenuItem>
          <DropdownMenuItem onPress={() => share()}>
            <ShareIcon />
            Share
          </DropdownMenuItem>
          {channel ? (
            <DropdownMenuItem
              onPress={() => open({ kind: "channel", id: channel.id })}
            >
              <TvIcon />
              {`Go to ${channel.name}`}
            </DropdownMenuItem>
          ) : null}
          {onRemove ? (
            <DropdownMenuItem onPress={onRemove.onPress}>
              <Trash2Icon />
              {onRemove.label}
            </DropdownMenuItem>
          ) : null}
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

/** White over any picture, under words that sit on it. */
export function VideoShade({ className }: { className?: string }) {
  return (
    <View
      pointerEvents="none"
      className={cn(
        "absolute inset-x-0 bottom-0 bg-linear-to-t from-black/75 to-transparent",
        className
      )}
    />
  )
}
