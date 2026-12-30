"use client"

import * as React from "react"
import { cn } from "cn"

import { VideoRow } from "@/registry/bases/__base__/blocks/video-01/components/video-card"
import { VideoComments } from "@/registry/bases/__base__/blocks/video-01/components/video-comments"
import { useVideoActions } from "@/registry/bases/__base__/blocks/video-01/components/video-controls"
import { videoIcons } from "@/registry/bases/__base__/blocks/video-01/components/video-icons"
import { VideoChannelRow } from "@/registry/bases/__base__/blocks/video-01/components/video-lists"
import { useVideoContext } from "@/registry/bases/__base__/blocks/video-01/hooks/use-video"
import { useVideoDrag } from "@/registry/bases/__base__/blocks/video-01/hooks/use-video-drag"
import {
  useVideoArrival,
  VIDEO_PICTURE,
} from "@/registry/bases/__base__/blocks/video-01/hooks/use-video-travel"
import {
  formatAgo,
  formatCount,
  formatViews,
  type VideoItem,
} from "@/registry/bases/__base__/blocks/video-01/lib/video-model"
import { getScrollBehavior } from "@/registry/bases/__base__/lib/motion-policy"
import {
  formatVideoTime,
  getVideoChapterIndex,
} from "@/registry/bases/__base__/lib/video-player-model"
import { AppShellContent } from "@/registry/bases/__base__/ui/app-shell"
import { Button } from "@/registry/bases/__base__/ui/button"
import { Switch } from "@/registry/bases/__base__/ui/switch"
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/registry/bases/__base__/ui/tabs"
import { VideoPlayer } from "@/registry/bases/__base__/ui/video-player"

/** Up next has a column of its own from this width, in pixels. */
const WIDE = 920

function useIsWide(ref: React.RefObject<HTMLElement | null>) {
  const [isWide, setWide] = React.useState(false)
  React.useLayoutEffect(() => {
    const element = ref.current
    if (!element) return
    const measure = () => setWide(element.clientWidth >= WIDE)
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => observer.disconnect()
  }, [ref])
  return isWide
}

/**
 * A video on its page. The list it came from stays under it, so making the
 * video small, or pulling it down on a phone, uncovers it where it was.
 */
export function VideoWatch({
  video,
  isPhone,
}: {
  video: VideoItem
  isPhone: boolean
}) {
  const { getChannel, minimize, playFrom, player } = useVideoContext()
  const channel = getChannel(video.channelId)
  const stageRef = React.useRef<HTMLDivElement>(null)
  const pageRef = React.useRef<HTMLElement>(null)
  const isWide = useIsWide(pageRef)
  const drag = useVideoDrag(pageRef, minimize)
  const [chapterIndex, setChapterIndex] = React.useState(0)
  useVideoArrival(stageRef, () =>
    stageRef.current
      ?.querySelector<HTMLElement>('[data-slot="video-player"]')
      ?.focus({ preventScroll: true })
  )

  /** Plays from a moment, with the picture in view. */
  function seek(seconds: number) {
    playFrom(seconds)
    const stage = stageRef.current
    stage?.scrollIntoView({
      block: "nearest",
      behavior: getScrollBehavior(stage),
    })
  }

  const stage = (
    <div
      ref={stageRef}
      {...VIDEO_PICTURE}
      {...(isPhone && drag)}
      className={cn(
        "group/stage relative z-10",
        isPhone
          ? "shrink-0 translate-y-(--video-drag,0px) scale-[calc(1-var(--video-small,0)*0.3)] touch-none in-data-settling:transition-[translate,scale] in-data-settling:duration-move in-data-settling:ease-move"
          : // As wide as leaves the title on screen.
            "mx-auto w-full max-w-[max(20rem,calc((100dvh-17rem)*16/9))] scroll-mt-(--density-16)"
      )}
    >
      <VideoPlayer
        {...player}
        src={video.src}
        poster={video.poster}
        tracks={video.tracks}
        chapters={video.chapters}
        aria-label={video.title}
        className={cn(isPhone && "rounded-none")}
        onTimeChange={(seconds) => {
          player.onTimeChange(seconds)
          setChapterIndex(getVideoChapterIndex(video.chapters ?? [], seconds))
        }}
      />
      {isPhone && (
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label="Make the video small"
          className="absolute start-(--density-8) top-(--density-8) rounded-full bg-black/45 text-white transition-opacity duration-move ease-move group-has-data-[controls=hidden]/stage:opacity-0 hover:bg-black/60 hover:text-white focus-visible:opacity-100"
          onClick={minimize}
        >
          {videoIcons.minimize}
        </Button>
      )}
    </div>
  )

  const about = (
    <div className="flex flex-col gap-(--density-16)">
      <h1 className="type-h3 text-balance">{video.title}</h1>
      <div className="flex flex-wrap items-center gap-x-(--density-24) gap-y-(--density-12)">
        {channel && (
          <div className={cn("min-w-0", !isWide && "w-full")}>
            <VideoChannelRow channel={channel} />
          </div>
        )}
        <VideoActionBar video={video} className={cn(isWide && "ms-auto")} />
      </div>
      <VideoAbout
        key={video.id}
        video={video}
        chapterIndex={chapterIndex}
        onSeek={seek}
      />
    </div>
  )
  const comments = <VideoComments key={video.id} video={video} onSeek={seek} />

  return (
    <article
      ref={pageRef}
      aria-label={video.title}
      className="group/watch absolute inset-0 z-10 flex flex-col"
    >
      <div
        aria-hidden
        className="absolute inset-0 animate-in bg-background opacity-[calc(1-var(--video-small,0))] duration-move ease-enter fade-in-0"
      />
      {isPhone && stage}
      <AppShellContent
        id="video-watch"
        className={cn(
          "@container animate-in duration-move ease-enter fade-in-0",
          isPhone &&
            "translate-y-(--video-drag,0px) opacity-[calc(1-var(--video-small,0)*1.6)] in-data-settling:transition-[translate,opacity] in-data-settling:duration-move in-data-settling:ease-move"
        )}
      >
        {/* One place for the picture at every width: moved, it would restart. */}
        <div
          className={cn(
            isWide
              ? "mx-auto grid max-w-[96rem] grid-cols-[minmax(0,1fr)_23.5rem] gap-(--density-gap-24) p-(--density-gap-24) pt-(--density-8)"
              : "p-(--density-16) @min-[40rem]:px-(--density-gap-24)"
          )}
        >
          <div className="flex min-w-0 flex-col gap-(--density-20)">
            {!isPhone && stage}
            {about}
            {isWide ? (
              <div className="mt-(--density-12)">{comments}</div>
            ) : (
              <Tabs defaultValue="next" className="gap-(--density-16)">
                <TabsList className="w-full">
                  <TabsTrigger value="next">Up next</TabsTrigger>
                  <TabsTrigger value="comments">Comments</TabsTrigger>
                </TabsList>
                <TabsContent value="next">
                  <VideoUpNext isTab />
                </TabsContent>
                <TabsContent value="comments">{comments}</TabsContent>
              </Tabs>
            )}
          </div>
          {isWide && <VideoUpNext />}
        </div>
      </AppShellContent>
    </article>
  )
}

function VideoActionBar({
  video,
  className,
}: {
  video: VideoItem
  className?: string
}) {
  const { getTime } = useVideoContext()
  const { isLiked, isSaved, like, likes, save, share } = useVideoActions(video)
  return (
    <div className={cn("flex flex-wrap gap-(--density-8)", className)}>
      <Button
        variant="outline"
        size="sm"
        aria-pressed={isLiked}
        className="tabular-nums aria-pressed:[&_svg]:fill-current"
        onClick={like}
      >
        {videoIcons.liked}
        <span className="sr-only">Like, </span>
        {formatCount(likes)}
      </Button>
      <Button variant="outline" size="sm" aria-pressed={isSaved} onClick={save}>
        {videoIcons.later}
        {isSaved ? "Saved" : "Watch later"}
      </Button>
      <Button variant="outline" size="sm" onClick={() => share(getTime())}>
        {videoIcons.share}
        Share
      </Button>
    </div>
  )
}

/** The description: its start, then the rest, the chapters and who made it. */
function VideoAbout({
  video,
  chapterIndex,
  onSeek,
}: {
  video: VideoItem
  chapterIndex: number
  onSeek: (seconds: number) => void
}) {
  const { now } = useVideoContext()
  const [isOpen, setOpen] = React.useState(false)
  const id = React.useId()
  return (
    <div className="flex flex-col items-start gap-(--density-8) rounded-(--radius-surface) bg-muted/60 p-(--density-14) type-base">
      <p className="font-medium">
        {formatViews(video.views)} · {formatAgo(video.at, now)}
      </p>
      <div id={id} className="flex w-full flex-col gap-(--density-16)">
        <p
          className={cn(
            "leading-normal text-pretty whitespace-pre-line",
            !isOpen && "line-clamp-2"
          )}
        >
          {isOpen ? video.description : video.description.split("\n")[0]}
        </p>
        {isOpen && video.chapters && (
          <ol aria-label="Chapters" className="-mx-(--density-8) flex flex-col">
            {video.chapters.map(({ start, title }, index) => (
              <li key={start}>
                <button
                  type="button"
                  aria-current={index === chapterIndex ? "time" : undefined}
                  className="flex min-h-(--density-36) w-full items-center gap-(--density-12) rounded-(--radius-control) px-(--density-8) text-start outline-none hover:bg-hover focus-visible:ring-1 focus-visible:ring-ring aria-[current=time]:font-medium"
                  onClick={() => onSeek(start)}
                >
                  <span className="w-(--density-36) shrink-0 text-primary-text tabular-nums">
                    {formatVideoTime(start, video.seconds)}
                  </span>
                  {title}
                </button>
              </li>
            ))}
          </ol>
        )}
        {isOpen && video.credit && (
          <p className="type-sm text-muted-foreground">
            <a
              href={video.credit.url}
              target="_blank"
              rel="noreferrer"
              className="rounded-(--radius-mark) underline underline-offset-2 outline-none hover:text-foreground focus-visible:ring-1 focus-visible:ring-ring"
            >
              {video.credit.text}
            </a>
          </p>
        )}
      </div>
      <Button
        variant="ghost"
        size="xs"
        aria-expanded={isOpen}
        aria-controls={id}
        className="-ms-(--density-8)"
        onClick={() => setOpen((current) => !current)}
      >
        {isOpen
          ? "Show less"
          : video.chapters
            ? "Show more and chapters"
            : "Show more"}
      </Button>
    </div>
  )
}

function VideoUpNext({
  isTab = false,
}: {
  /** The tab over it already says its name. */
  isTab?: boolean
}) {
  const { playsNext, setPlaysNext, upNext } = useVideoContext()
  return (
    <section
      aria-labelledby="video-up-next"
      className="flex min-w-0 flex-col gap-(--density-12)"
    >
      <div className="flex min-h-(--density-32) items-center justify-between gap-(--density-12)">
        <h2 id="video-up-next" className={cn("type-h4", isTab && "sr-only")}>
          Up next
        </h2>
        <label
          className={cn(
            "flex cursor-pointer items-center gap-(--density-8) type-sm text-muted-foreground",
            isTab && "flex-1 justify-between type-base"
          )}
        >
          {isTab ? "Play the next one by itself" : "Autoplay"}
          <Switch
            size="sm"
            checked={playsNext}
            onCheckedChange={setPlaysNext}
          />
        </label>
      </div>
      <ul className="flex flex-col gap-(--density-12)">
        {upNext.map((video) => (
          <VideoRow key={video.id} video={video} size="sm" />
        ))}
      </ul>
    </section>
  )
}
