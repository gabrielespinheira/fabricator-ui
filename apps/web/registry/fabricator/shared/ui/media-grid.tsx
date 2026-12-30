"use client"

import * as React from "react"
import { cn } from "cn"

import {
  getAttachmentKind,
  getAttachmentLabel,
} from "@/registry/bases/__base__/lib/attachment-model"
import { useLabels } from "@/registry/bases/__base__/lib/locale"
import {
  MEDIA_GRID_LABELS,
  type MediaGridLabels,
} from "@/registry/bases/__base__/lib/media-grid-labels"
import {
  getMediaGridCount,
  getMediaGridFile,
  getMediaGridRatio,
  MEDIA_GRID_MAX,
} from "@/registry/bases/__base__/lib/media-grid-model"
import { formatVideoTime } from "@/registry/bases/__base__/lib/video-player-model"
import {
  Attachment,
  type AttachmentFile,
  AttachmentPreview,
  AttachmentRemove,
  AttachmentTrigger,
  useAttachment,
} from "@/registry/bases/__base__/ui/attachment"
import { Spinner } from "@/registry/bases/__base__/ui/spinner"
import { IconPlaceholder } from "@/app/(create)/components/icon-placeholder"

// Up to four pictures or videos in one block, each opening in Attachment's
// full-screen preview, which swipes through all of them. The tiles are
// Attachments, so a grid inside a wider AttachmentPreview can join it.

const MediaGridTileContext = React.createContext({
  index: 0,
  total: 1,
  shown: 1,
  maxHeight: 512,
  labels: MEDIA_GRID_LABELS,
})

/** Tells a tile its place. Memoized, so only a tile whose place changed draws. */
function MediaGridTile({
  index,
  total,
  shown,
  maxHeight,
  labels,
  children,
}: React.ContextType<typeof MediaGridTileContext> & {
  children: React.ReactNode
}) {
  const place = React.useMemo(
    () => ({ index, total, shown, maxHeight, labels }),
    [index, total, shown, maxHeight, labels]
  )
  return <MediaGridTileContext value={place}>{children}</MediaGridTileContext>
}

type MediaGridProps = React.ComponentProps<"div"> & {
  /** How many tiles show, from 1 to 4. The last one counts the rest. */
  max?: number
  /** How tall a picture on its own can get, in pixels. */
  maxHeight?: number
  /**
   * Opens the tiles full screen. Turn it off to put several grids in one
   * `AttachmentPreview`, or for tiles that don't open.
   */
  preview?: boolean
  /** Its words, over the ones set at the root. */
  labels?: Partial<MediaGridLabels>
}

function MediaGrid({
  className,
  max = MEDIA_GRID_MAX,
  maxHeight = 512,
  preview = true,
  labels: ownLabels,
  children,
  ...props
}: MediaGridProps) {
  const labels = useLabels(MEDIA_GRID_LABELS, ownLabels)
  const tiles = React.Children.toArray(children)
  const total = tiles.length
  const { shown } = getMediaGridCount(total, max)
  if (total === 0) return null
  const grid = (
    <div
      role={total > 1 ? "group" : undefined}
      aria-label={total > 1 ? labels.group : undefined}
      data-slot="media-grid"
      data-count={shown}
      className={cn(
        "cn-media-grid group/media-grid grid w-full min-w-0 data-[count=2]:aspect-video data-[count=2]:grid-cols-2 data-[count=2]:grid-rows-1 data-[count=2]:overflow-hidden data-[count=3]:aspect-video data-[count=3]:grid-cols-2 data-[count=3]:grid-rows-2 data-[count=3]:overflow-hidden data-[count=3]:*:first:row-span-2 data-[count=4]:aspect-video data-[count=4]:grid-cols-2 data-[count=4]:grid-rows-2 data-[count=4]:overflow-hidden",
        className
      )}
      {...props}
    >
      {tiles.map((tile, index) => (
        <MediaGridTile
          key={React.isValidElement(tile) ? tile.key : index}
          index={index}
          total={total}
          shown={shown}
          maxHeight={maxHeight}
          labels={labels}
        >
          {tile}
        </MediaGridTile>
      ))}
    </div>
  )
  return preview ? <AttachmentPreview>{grid}</AttachmentPreview> : grid
}

type MediaGridItemProps = Omit<
  React.ComponentProps<typeof Attachment>,
  "file" | "size" | "orientation"
> & {
  /** The picture or video, as Attachment takes it. */
  file: AttachmentFile
  /** What the picture shows. The file's name when absent. */
  alt?: string
  /** The picture's own size, which gives it its shape when it's on its own. */
  width?: number
  height?: number
  /** A video's length in seconds. */
  duration?: number
}

/** One picture or video. `children` go over it: a badge, a caption. */
function MediaGridItem({
  file: source,
  alt,
  width,
  height,
  duration,
  state = "done",
  onRemove,
  className,
  style,
  children,
  ...props
}: MediaGridItemProps) {
  const { index, total, shown, maxHeight, labels } =
    React.use(MediaGridTileContext)
  const file = getMediaGridFile(source)
  // The rest aren't drawn, but they're pages of the preview.
  if (index >= shown)
    return (
      <Attachment hidden file={file}>
        {null}
      </Attachment>
    )
  const label = alt ?? getAttachmentLabel(file)
  const more = index === shown - 1 ? total - shown : 0
  const ratio = getMediaGridRatio({ width, height })
  const isBusy = state === "uploading" || state === "processing"
  return (
    <Attachment
      data-slot="media-grid-item"
      file={file}
      state={state}
      orientation="vertical"
      className={cn("cn-media-grid-item overflow-hidden", className)}
      style={
        shown === 1
          ? {
              aspectRatio: ratio,
              width: `min(100%, ${Math.round(maxHeight * ratio)}px)`,
              ...style,
            }
          : style
      }
      {...props}
    >
      <MediaGridPicture file={file} label={label} duration={duration} />
      {more > 0 && (
        <span
          data-slot="media-grid-more"
          aria-hidden
          className="cn-media-grid-more pointer-events-none absolute inset-0 flex items-center justify-center"
        >
          +{more}
        </span>
      )}
      <MediaGridTrigger
        aria-label={labels.open(label, { at: index + 1, total, more })}
      />
      {isBusy && (
        <span
          data-slot="media-grid-progress"
          className="cn-media-grid-progress pointer-events-none absolute inset-0 z-10 flex items-center justify-center"
        >
          <Spinner
            aria-label={
              state === "processing"
                ? labels.processing(label)
                : labels.uploading(label)
            }
          />
        </span>
      )}
      {children}
      {onRemove && !isBusy && (
        <AttachmentRemove
          aria-label={labels.remove(label)}
          onClick={onRemove}
          className="cn-media-grid-remove"
        />
      )}
    </Attachment>
  )
}

/** The whole tile opens it, where there's a preview to open it in. */
function MediaGridTrigger(props: React.ComponentProps<"button">) {
  const { open } = useAttachment()
  if (!open) return null
  return <AttachmentTrigger className="cn-media-grid-trigger" {...props} />
}

function MediaGridPicture({
  file,
  label,
  duration,
}: {
  file: AttachmentFile
  label: string
  duration?: number
}) {
  const { open } = useAttachment()
  const [failed, setFailed] = React.useState<string>()
  const isVideo = getAttachmentKind(file) === "video"
  const picture = file.thumbnail ?? (isVideo ? undefined : file.src)
  // The button over it already says what it shows.
  const alt = open ? "" : label
  return (
    <span
      data-slot="media-grid-media"
      className="cn-media-grid-media absolute inset-0 flex items-center justify-center"
    >
      {picture && failed !== picture ? (
        // eslint-disable-next-line @next/next/no-img-element -- any host, any size
        <img
          src={picture}
          alt={alt}
          draggable={false}
          loading="lazy"
          decoding="async"
          onError={() => setFailed(picture)}
          className="size-full object-cover"
        />
      ) : isVideo && file.src ? (
        // Its first frame stands in for a poster.
        <video
          src={file.src}
          aria-label={alt || undefined}
          aria-hidden={alt ? undefined : true}
          muted
          playsInline
          preload="metadata"
          tabIndex={-1}
          className="size-full object-cover"
        />
      ) : (
        <IconPlaceholder
          lucide="ImageIcon"
          tabler="IconPhoto"
          hugeicons="ImageIcon"
          phosphor="ImageIcon"
          remixicon="RiImageLine"
          role={alt ? "img" : undefined}
          aria-label={alt || undefined}
          aria-hidden={alt ? undefined : true}
        />
      )}
      {isVideo && (
        <span
          data-slot="media-grid-play"
          aria-hidden
          className="cn-media-grid-play absolute inset-0 m-auto flex items-center justify-center"
        >
          <IconPlaceholder
            lucide="PlayIcon"
            tabler="IconPlayerPlay"
            hugeicons="PlayIcon"
            phosphor="PlayIcon"
            remixicon="RiPlayFill"
          />
        </span>
      )}
      {isVideo && duration !== undefined && (
        <span
          data-slot="media-grid-duration"
          className="cn-media-grid-duration absolute"
        >
          {formatVideoTime(duration)}
        </span>
      )}
    </span>
  )
}

export {
  MEDIA_GRID_LABELS,
  MediaGrid,
  MediaGridItem,
  type MediaGridItemProps,
  type MediaGridLabels,
  type MediaGridProps,
}
