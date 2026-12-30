import * as React from "react"
import { ThumbsUpIcon } from "@fabricator-ui/icons-react-native"
import { cn } from "cn"
import { Pressable, Share, View } from "react-native"
import { KeyboardAvoidingView } from "react-native-keyboard-controller"
import { useResolveClassNames } from "uniwind"

import {
  useSaas,
  useSaasQuery,
} from "@/registry/bases/__base__/blocks/saas-01/hooks/use-saas"
import { PEOPLE } from "@/registry/bases/__base__/blocks/saas-01/lib/saas-data"
import {
  createId,
  ME,
} from "@/registry/bases/__base__/blocks/saas-01/lib/saas-model"
import {
  getOtherVideos,
  getVideo,
  type SaasVideo,
  VIDEO_COMMENTS,
  VIDEO_SOURCE,
} from "@/registry/bases/__base__/blocks/saas-01/lib/saas-video-data"
import {
  getMediaUrl,
  SaasVideoThumbnail,
} from "@/registry/native/blocks/saas-01/components/saas-art"
import { SaasComposer } from "@/registry/native/blocks/saas-01/components/saas-composer"
import {
  APP_ICONS,
  saasIcons,
} from "@/registry/native/blocks/saas-01/components/saas-icons"
import {
  SaasWaiting,
  SaasWaitingRows,
} from "@/registry/native/blocks/saas-01/components/saas-loading"
import {
  PersonAvatar,
  SaasHeader,
} from "@/registry/native/blocks/saas-01/components/saas-parts"
import { notifySaas } from "@/registry/native/blocks/saas-01/lib/saas-notify"
import {
  reaches,
  useContentWidth,
} from "@/registry/native/hooks/use-content-width"
import { AppShellContent, useAppShell } from "@/registry/native/ui/app-shell"
import { Avatar } from "@/registry/native/ui/avatar"
import { Button } from "@/registry/native/ui/button"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/registry/native/ui/empty"
import { InputSearch } from "@/registry/native/ui/input-group"
import { Skeleton } from "@/registry/native/ui/skeleton"
import { Text } from "@/registry/native/ui/text"
import { VideoPlayer } from "@/registry/native/ui/video-player"

/** The customers' academy: one video playing, the rest beside it. */
export function SaasVideos() {
  const { state } = useSaas()
  const { isLoading } = useSaasQuery("videos")
  const { size } = useAppShell()
  const { width, onLayout } = useContentWidth()
  const [search, setSearch] = React.useState("")
  const query = search.trim()
  const video = getVideo(state.open.videos)
  const others = getOtherVideos(video, search)
  const isWide = reaches(width, "4xl")

  return (
    <>
      <SaasHeader title="Videos">
        <InputSearch
          accessibilityLabel="Search videos"
          placeholder="Search"
          value={search}
          onValueChange={setSearch}
          groupProps={{ className: size === "phone" ? "w-36" : "w-64" }}
        />
      </SaasHeader>
      <KeyboardAvoidingView
        behavior="padding"
        automaticOffset
        style={{ flex: 1, minHeight: 0 }}
      >
        <AppShellContent
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive"
        >
          <View
            onLayout={onLayout}
            className={cn(
              "w-full max-w-screen-xl gap-(--density-gap-24) self-center px-(--density-16) pb-(--density-gap-32)",
              isWide && "flex-row"
            )}
          >
            <View className={cn("min-w-0", isWide && "flex-1")}>
              {isLoading ? (
                <WaitingVideo />
              ) : video ? (
                <Watching key={video.id} video={video} />
              ) : null}
            </View>
            {/* Under the video on a phone, whose height isn't known yet. */}
            {isLoading && !isWide ? null : (
              <View className={cn(isWide && "w-80 shrink-0")}>
                <Text
                  role="heading"
                  aria-level={2}
                  weight="medium"
                  className="pb-(--density-gap-12)"
                >
                  {query ? "Results" : "Up next"}
                </Text>
                {isLoading ? (
                  <SaasWaitingRows
                    count={4}
                    rowClassName="h-24"
                    className="gap-(--density-gap-4)"
                  />
                ) : others.length === 0 ? (
                  <Empty className="px-0">
                    <EmptyHeader>
                      <EmptyTitle>No video matches</EmptyTitle>
                      <EmptyDescription>Try another word.</EmptyDescription>
                    </EmptyHeader>
                    <EmptyContent>
                      <Button variant="outline" onPress={() => setSearch("")}>
                        Clear search
                      </Button>
                    </EmptyContent>
                  </Empty>
                ) : (
                  <View className="gap-(--density-gap-4)">
                    {others.map((other) => (
                      <NextVideo
                        key={other.id}
                        video={other}
                        onOpen={() => setSearch("")}
                      />
                    ))}
                  </View>
                )}
              </View>
            )}
          </View>
        </AppShellContent>
      </KeyboardAvoidingView>
    </>
  )
}

function WaitingVideo() {
  return (
    <SaasWaiting className="gap-(--density-gap-16)">
      <Skeleton className="aspect-video w-full rounded-(--radius-surface)" />
      <Skeleton className="h-(--density-32) w-3/5" />
      <Skeleton className="h-(--density-40) w-full" />
    </SaasWaiting>
  )
}

const describeVideo = ({ views, age }: SaasVideo) =>
  `${views}, ${age.toLowerCase()}`

function NextVideo({
  video,
  onOpen,
}: {
  video: SaasVideo
  onOpen: () => void
}) {
  const { open } = useSaas()
  return (
    <Pressable
      role="button"
      accessibilityLabel={`${video.title}, ${video.length}, ${describeVideo(video)}`}
      onPress={() => {
        open("videos", video.id)
        onOpen()
      }}
      className="corner-curve -mx-(--density-8) flex-row items-start gap-(--density-gap-12) rounded-(--radius-control) p-(--density-8) active:bg-hover"
    >
      <SaasVideoThumbnail video={video} className="w-36 shrink-0" />
      <View className="min-w-0 flex-1 gap-(--density-4)">
        <Text weight="medium" numberOfLines={2}>
          {video.title}
        </Text>
        <Text variant="sm" tone="muted">
          {describeVideo(video)}
        </Text>
      </View>
    </Pressable>
  )
}

function Watching({ video }: { video: SaasVideo }) {
  const { color } = useResolveClassNames("text-foreground")
  const [isLiked, setLiked] = React.useState(false)
  const [comments, setComments] = React.useState(VIDEO_COMMENTS[video.id] ?? [])
  const [draft, setDraft] = React.useState("")

  return (
    <View className="min-w-0 gap-(--density-gap-16)">
      <VideoPlayer
        {...VIDEO_SOURCE}
        poster={getMediaUrl(video.image)}
        title={video.title}
        chapters={video.chapters}
        preload="none"
        className="w-full"
      />
      <Text variant="h2" role="heading" aria-level={2}>
        {video.title}
      </Text>
      <View className="flex-row flex-wrap items-center gap-(--density-gap-12)">
        <Avatar size="lg" alt="" fallback={APP_ICONS.videos} />
        <View className="min-w-0 flex-1">
          <Text weight="medium" numberOfLines={1}>
            Acme Academy
          </Text>
          <Text variant="sm" tone="muted" numberOfLines={1}>
            {describeVideo(video)}
          </Text>
        </View>
        <View className="shrink-0 flex-row gap-(--density-gap-8)">
          <Button
            variant="outline"
            size="sm"
            accessibilityState={{ selected: isLiked }}
            onPress={() => setLiked((liked) => !liked)}
          >
            <ThumbsUpIcon
              fill={isLiked && typeof color === "string" ? color : "none"}
            />
            {isLiked ? "Liked" : "Like"}
          </Button>
          <Button
            variant="outline"
            size="sm"
            onPress={() => {
              Share.share({
                title: video.title,
                message: VIDEO_SOURCE.src,
              }).catch(() => notifySaas("The link wasn’t shared"))
            }}
          >
            {saasIcons.share}
            Share
          </Button>
        </View>
      </View>
      <Text tone="muted">{video.description}</Text>
      <View className="gap-(--density-gap-16) pt-(--density-gap-8)">
        <Text role="heading" aria-level={3} weight="medium">
          {comments.length === 0
            ? "No comments yet"
            : `${comments.length} ${comments.length === 1 ? "comment" : "comments"}`}
        </Text>
        <SaasComposer
          label="Add a comment"
          draft={draft}
          onDraftChange={setDraft}
          onSend={(text) =>
            setComments((list) => [
              { id: createId("comment"), author: ME, text },
              ...list,
            ])
          }
        />
        {comments.map(({ id, author, text }) => (
          <View key={id} className="flex-row gap-(--density-gap-12)">
            <PersonAvatar id={author} size="lg" />
            <View className="min-w-0 flex-1">
              <Text weight="medium">{PEOPLE[author].name}</Text>
              <Text>{text}</Text>
            </View>
          </View>
        ))}
      </View>
    </View>
  )
}
