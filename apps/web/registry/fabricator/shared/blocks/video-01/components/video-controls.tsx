"use client"

import * as React from "react"

import { videoIcons } from "@/registry/bases/__base__/blocks/video-01/components/video-icons"
import { useVideoContext } from "@/registry/bases/__base__/blocks/video-01/hooks/use-video"
import { getShareLink } from "@/registry/bases/__base__/blocks/video-01/lib/video-api"
import {
  type VideoChannel,
  type VideoItem,
} from "@/registry/bases/__base__/blocks/video-01/lib/video-model"
import { formatVideoTime } from "@/registry/bases/__base__/lib/video-player-model"
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@/registry/bases/__base__/ui/avatar"
import { Button } from "@/registry/bases/__base__/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/registry/bases/__base__/ui/dropdown-menu"
import { toast } from "@/registry/bases/__base__/ui/toast"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/registry/bases/__base__/ui/tooltip"

/** A short report of what just happened, with a way back. */
export function notifyVideo(
  message: string,
  action?: { label: string; onSelect: () => void }
) {
  const id = toast.add({
    title: message,
    actionProps: action && {
      children: action.label,
      onClick: () => {
        action.onSelect()
        toast.close(id)
      },
    },
  })
}

/** An icon button named by a tooltip. */
export function VideoIconButton({
  label,
  isPressed,
  ...props
}: Omit<React.ComponentProps<typeof Button>, "aria-label"> & {
  label: string
  isPressed?: boolean
}) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={label}
            aria-pressed={isPressed}
            {...props}
          />
        }
      />
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  )
}

export function VideoChannelAvatar({
  channel,
  ...props
}: Omit<React.ComponentProps<typeof Avatar>, "children"> & {
  channel: VideoChannel
}) {
  return (
    // Always beside the name, or in a button that says it.
    <Avatar aria-hidden {...props}>
      <AvatarImage src={channel.image} alt="" />
      <AvatarFallback>{channel.name.slice(0, 1)}</AvatarFallback>
    </Avatar>
  )
}

export function VideoSubscribeButton({
  channel,
  ...props
}: { channel: VideoChannel } & Pick<
  React.ComponentProps<typeof Button>,
  "size" | "className" | "variant"
>) {
  const { library, toggle } = useVideoContext()
  const isSubscribed = library.subscriptions.includes(channel.id)
  return (
    <Button
      size="sm"
      variant={isSubscribed ? "outline" : "default"}
      {...props}
      aria-pressed={isSubscribed}
      aria-label={`${isSubscribed ? "Subscribed" : "Subscribe"} to ${channel.name}`}
      onClick={() => {
        toggle("subscriptions", channel.id)
        if (isSubscribed)
          notifyVideo(`Unsubscribed from ${channel.name}`, {
            label: "Undo",
            onSelect: () => toggle("subscriptions", channel.id),
          })
      }}
    >
      {isSubscribed ? "Subscribed" : "Subscribe"}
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
        { label: "Undo", onSelect: () => toggle("later", video.id) }
      )
    },
    /** Copies a link, to the moment it was shared from. */
    share: async (seconds = 0) => {
      try {
        await navigator.clipboard.writeText(getShareLink(video.id, seconds))
        notifyVideo(
          seconds >= 1
            ? `Copied a link that starts at ${formatVideoTime(seconds)}`
            : "Copied a link"
        )
      } catch {
        notifyVideo("Couldn’t copy the link.")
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
  onRemove?: { label: string; onSelect: () => void }
}) {
  const { getChannel, open } = useVideoContext()
  const { isSaved, save, share } = useVideoActions(video)
  const channel = getChannel(video.channelId)
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={`More for ${video.title}`}
            className="relative z-1 -me-(--density-8) shrink-0 text-muted-foreground"
          />
        }
      >
        {videoIcons.more}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-auto min-w-52">
        <DropdownMenuGroup>
          <DropdownMenuItem onClick={save}>
            {videoIcons.later}
            {isSaved ? "Remove from Watch later" : "Save to Watch later"}
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => share()}>
            {videoIcons.share}
            Copy link
          </DropdownMenuItem>
          {channel && (
            <DropdownMenuItem
              onClick={() => open({ kind: "channel", id: channel.id })}
            >
              {videoIcons.subscriptions}
              Go to {channel.name}
            </DropdownMenuItem>
          )}
          {onRemove && (
            <DropdownMenuItem onClick={onRemove.onSelect}>
              {videoIcons.trash}
              {onRemove.label}
            </DropdownMenuItem>
          )}
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
