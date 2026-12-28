"use client"

import * as React from "react"
import { cn } from "cn"

import { SaasVideoThumbnail } from "@/registry/bases/__base__/blocks/saas-01/components/saas-art"
import { SaasComposer } from "@/registry/bases/__base__/blocks/saas-01/components/saas-composer"
import {
  APP_ICONS,
  saasIcons,
} from "@/registry/bases/__base__/blocks/saas-01/components/saas-icons"
import {
  SaasWaiting,
  SaasWaitingRows,
} from "@/registry/bases/__base__/blocks/saas-01/components/saas-loading"
import {
  PersonAvatar,
  SaasHeader,
} from "@/registry/bases/__base__/blocks/saas-01/components/saas-parts"
import {
  notifySaas,
  useSaas,
  useSaasQuery,
} from "@/registry/bases/__base__/blocks/saas-01/hooks/use-saas"
import { PEOPLE } from "@/registry/bases/__base__/blocks/saas-01/lib/saas-data"
import {
  ME,
  type PersonId,
} from "@/registry/bases/__base__/blocks/saas-01/lib/saas-model"
import {
  type SaasVideo,
  VIDEO_SOURCE,
  VIDEOS,
} from "@/registry/bases/__base__/blocks/saas-01/lib/saas-video-data"
import { AppShellContent } from "@/registry/bases/__base__/ui/app-shell"
import { Avatar, AvatarFallback } from "@/registry/bases/__base__/ui/avatar"
import { Button } from "@/registry/bases/__base__/ui/button"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/registry/bases/__base__/ui/empty"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/registry/bases/__base__/ui/input-group"
import { VideoPlayer } from "@/registry/bases/__base__/ui/video-player"

type VideoComment = { id: string; author: PersonId; text: string }
import { Skeleton } from "@/registry/bases/__base__/ui/skeleton"

const COMMENTS: Record<string, VideoComment[]> = {
  exporting: [
    {
      id: "schedule",
      author: "sofia",
      text: "Our finance team will use the schedule. Thank you.",
    },
    {
      id: "chapter",
      author: "lucas",
      text: "The chapter on schedules is at 0:30.",
    },
  ],
}

/** The customers' academy: one video playing, the rest beside it. */
export default function SaasVideos() {
  const { state } = useSaas()
  const { isLoading } = useSaasQuery("videos")
  const [search, setSearch] = React.useState("")
  const video = VIDEOS.find(({ id }) => id === state.open.videos) ?? VIDEOS[0]
  const query = search.trim().toLowerCase()
  const others = VIDEOS.filter(
    ({ id, title }) =>
      (query ? true : id !== video?.id) && title.toLowerCase().includes(query)
  )

  return (
    <>
      <SaasHeader title="Videos">
        <InputGroup className="w-36 sm:w-64">
          <InputGroupAddon>{saasIcons.search}</InputGroupAddon>
          <InputGroupInput
            type="search"
            aria-label="Search videos"
            placeholder="Search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </InputGroup>
      </SaasHeader>
      <AppShellContent>
        <div className="mx-auto grid w-full max-w-screen-xl gap-(--density-gap-24) px-(--density-16) pb-(--density-gap-32) @4xl/app-shell:grid-cols-[minmax(0,1fr)_20rem]">
          {isLoading ? (
            <WaitingVideo />
          ) : (
            video && <Watching key={video.id} video={video} />
          )}
          <section
            aria-label={query ? "Results" : "Up next"}
            // Under the video on a phone, whose height isn't known yet.
            className={cn(isLoading && "@max-4xl/app-shell:hidden")}
          >
            <h2 className="pb-(--density-gap-12) font-medium">
              {query ? "Results" : "Up next"}
            </h2>
            {isLoading ? (
              <SaasWaitingRows
                count={4}
                rowClassName="h-24.25"
                className="gap-(--density-gap-4)"
              />
            ) : others.length === 0 ? (
              <Empty className="px-0">
                <EmptyHeader>
                  <EmptyTitle>No video matches</EmptyTitle>
                  <EmptyDescription>Try another word.</EmptyDescription>
                </EmptyHeader>
                <EmptyContent>
                  <Button variant="outline" onClick={() => setSearch("")}>
                    Clear search
                  </Button>
                </EmptyContent>
              </Empty>
            ) : (
              <div className="flex flex-col gap-(--density-gap-4)">
                {others.map((other) => (
                  <NextVideo
                    key={other.id}
                    video={other}
                    onOpen={() => setSearch("")}
                  />
                ))}
              </div>
            )}
          </section>
        </div>
      </AppShellContent>
    </>
  )
}

function WaitingVideo() {
  return (
    <SaasWaiting className="flex min-w-0 flex-col gap-(--density-gap-16)">
      <Skeleton className="aspect-video w-full rounded-(--radius-surface)" />
      <Skeleton className="h-(--density-32) w-3/5" />
      <Skeleton className="h-(--density-40) w-full" />
    </SaasWaiting>
  )
}

function NextVideo({
  video,
  onOpen,
}: {
  video: SaasVideo
  onOpen: () => void
}) {
  const { open } = useSaas()
  return (
    <button
      type="button"
      onClick={() => {
        open("videos", video.id)
        onOpen()
      }}
      className="-mx-(--density-8) flex items-start gap-(--density-gap-12) rounded-(--radius-control) p-(--density-8) text-start outline-none hover:bg-hover focus-visible:ring-1 focus-visible:ring-ring"
    >
      <SaasVideoThumbnail video={video} className="w-36 shrink-0" />
      <span className="flex min-w-0 flex-col gap-(--density-4)">
        <span className="line-clamp-2 leading-snug font-medium">
          {video.title}
        </span>
        <span className="text-(length:--type-sm-size) leading-(--type-sm-leading) text-muted-foreground">
          {video.views}, {video.age.toLowerCase()}
        </span>
      </span>
    </button>
  )
}

function Watching({ video }: { video: SaasVideo }) {
  const [isLiked, setLiked] = React.useState(false)
  const [comments, setComments] = React.useState(COMMENTS[video.id] ?? [])
  const [draft, setDraft] = React.useState("")

  return (
    <article className="flex min-w-0 flex-col gap-(--density-gap-16)">
      <VideoPlayer
        {...VIDEO_SOURCE}
        poster={video.image}
        title={video.title}
        chapters={video.chapters}
        preload="none"
        className="w-full"
      />
      <h2 className="text-(length:--type-h2-size) leading-(--type-h2-leading) weight-semibold text-balance">
        {video.title}
      </h2>
      <div className="flex flex-wrap items-center gap-(--density-gap-12)">
        <Avatar size="lg" aria-hidden>
          <AvatarFallback className="[&_svg]:size-(--density-icon-18)">
            {APP_ICONS.videos}
          </AvatarFallback>
        </Avatar>
        <div className="min-w-0 flex-1">
          <p className="font-medium">Acme Academy</p>
          <p className="text-(length:--type-sm-size) leading-(--type-sm-leading) text-muted-foreground">
            {video.views}, {video.age.toLowerCase()}
          </p>
        </div>
        <div className="flex gap-(--density-gap-8)">
          <Button
            variant="outline"
            size="sm"
            aria-pressed={isLiked}
            data-icon-style="outline"
            className="aria-pressed:bg-active aria-pressed:[&_svg]:fill-current"
            onClick={() => setLiked((liked) => !liked)}
          >
            {saasIcons.like}
            {isLiked ? "Liked" : "Like"}
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              void navigator.clipboard.writeText(VIDEO_SOURCE.src)
              notifySaas("Link copied")
            }}
          >
            {saasIcons.share}
            Share
          </Button>
        </div>
      </div>
      <p className="text-pretty text-muted-foreground">{video.description}</p>
      <section className="flex flex-col gap-(--density-gap-16) pt-(--density-gap-8)">
        <h3 className="font-medium">
          {comments.length === 0
            ? "No comments yet"
            : `${comments.length} ${comments.length === 1 ? "comment" : "comments"}`}
        </h3>
        <SaasComposer
          label="Add a comment"
          draft={draft}
          onDraftChange={setDraft}
          onSend={(text) =>
            setComments((list) => [
              { id: crypto.randomUUID(), author: ME, text },
              ...list,
            ])
          }
        />
        {comments.map(({ id, author, text }) => (
          <div key={id} className="flex gap-(--density-gap-12)">
            <PersonAvatar id={author} size="lg" />
            <div className="min-w-0">
              <p className="font-medium">{PEOPLE[author].name}</p>
              <p className="wrap-break-word whitespace-pre-line">{text}</p>
            </div>
          </div>
        ))}
      </section>
    </article>
  )
}
