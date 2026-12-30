import * as React from "react"
import { ImageIcon, PlayIcon } from "@fabricator-ui/icons-react-native"
import { cn } from "cn"
import { Image, View } from "react-native"
import { useCSSVariable, useResolveClassNames } from "uniwind"

import {
  getAttachmentKind,
  getAttachmentLabel,
} from "@/registry/fabricator/shared/lib/attachment-model"
import { useLabels } from "@/registry/fabricator/shared/lib/locale"
import {
  MEDIA_GRID_LABELS,
  type MediaGridLabels,
} from "@/registry/fabricator/shared/lib/media-grid-labels"
import {
  getMediaGridCount,
  getMediaGridFile,
  getMediaGridRatio,
  MEDIA_GRID_MAX,
} from "@/registry/fabricator/shared/lib/media-grid-model"
import { formatVideoTime } from "@/registry/fabricator/shared/lib/video-player-model"
import { parseNumber } from "@/registry/native/lib/motion-tokens"
import {
  Attachment,
  type AttachmentFile,
  AttachmentPreview,
  AttachmentRemove,
  AttachmentTrigger,
  useAttachment,
} from "@/registry/native/ui/attachment"
import { Spinner } from "@/registry/native/ui/spinner"
import { Text } from "@/registry/native/ui/text"

// Up to four pictures or videos in one block, each opening in Attachment's
// full-screen preview, which swipes through all of them. The website lays the
// tiles on a grid; here they're rows inside one frame, in the same order.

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

type MediaGridProps = React.ComponentProps<typeof View> & {
  /** How many tiles show, from 1 to 4. The last one counts the rest. */
  max?: number
  /** How tall a picture on its own can get, in points. */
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
  const items = React.Children.toArray(children)
  const total = items.length
  const { shown } = getMediaGridCount(total, max)
  if (total === 0) return null
  const tiles = items.map((tile, index) => (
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
  ))
  const [first, second, third, fourth] = tiles
  const grid = (
    <View
      accessibilityLabel={total > 1 ? labels.group : undefined}
      data-slot="media-grid"
      data-single={shown === 1}
      className={cn(
        "cn-media-grid w-full min-w-0 data-[single=false]:aspect-video data-[single=false]:overflow-hidden",
        className
      )}
      {...props}
    >
      {shown === 1 ? (
        first
      ) : shown === 4 ? (
        <>
          <View className="cn-media-grid-row min-h-0 flex-1 flex-row">
            {first}
            {second}
          </View>
          <View className="cn-media-grid-row min-h-0 flex-1 flex-row">
            {third}
            {fourth}
          </View>
        </>
      ) : (
        <View className="cn-media-grid-row min-h-0 flex-1 flex-row">
          {first}
          {shown === 2 ? (
            second
          ) : (
            <View className="cn-media-grid-column min-w-0 flex-1">
              {second}
              {third}
            </View>
          )}
        </View>
      )}
      {tiles.slice(shown)}
    </View>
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
      <Attachment file={file} className="hidden">
        {null}
      </Attachment>
    )
  const label = alt ?? getAttachmentLabel(file)
  const more = index === shown - 1 ? total - shown : 0
  const ratio = getMediaGridRatio({ width, height })
  const isBusy = state === "uploading" || state === "processing"
  const isSingle = shown === 1
  return (
    <Attachment
      data-slot="media-grid-item"
      file={file}
      state={state}
      orientation="vertical"
      data-single={isSingle}
      className={cn(
        "cn-media-grid-item overflow-hidden data-[single=false]:min-h-0 data-[single=false]:flex-1 data-[single=false]:self-stretch",
        className
      )}
      style={
        isSingle
          ? [
              { aspectRatio: ratio, maxWidth: Math.round(maxHeight * ratio) },
              style,
            ]
          : style
      }
      {...props}
    >
      <MediaGridPicture
        file={file}
        label={label}
        duration={duration}
        isDimmed={isBusy}
      />
      {more > 0 ? (
        <View
          data-slot="media-grid-more"
          aria-hidden
          pointerEvents="none"
          className="cn-media-grid-more absolute inset-0 items-center justify-center"
        >
          <Text className="cn-media-grid-more-text">+{more}</Text>
        </View>
      ) : null}
      <MediaGridTrigger
        aria-label={labels.open(label, { at: index + 1, total, more })}
      />
      {isBusy ? (
        <View
          data-slot="media-grid-progress"
          pointerEvents="none"
          className="cn-media-grid-progress absolute inset-0 z-10 items-center justify-center"
        >
          <Spinner
            aria-label={
              state === "processing"
                ? labels.processing(label)
                : labels.uploading(label)
            }
          />
        </View>
      ) : null}
      {children}
      {onRemove && !isBusy ? (
        <AttachmentRemove
          aria-label={labels.remove(label)}
          onPress={onRemove}
          className="cn-media-grid-remove"
        />
      ) : null}
    </Attachment>
  )
}

/** The whole tile opens it, where there's a preview to open it in. */
function MediaGridTrigger(
  props: React.ComponentProps<typeof AttachmentTrigger>
) {
  const { open } = useAttachment()
  if (!open) return null
  return <AttachmentTrigger className="cn-media-grid-trigger" {...props} />
}

function MediaGridPicture({
  file,
  label,
  duration,
  isDimmed,
}: {
  file: AttachmentFile
  label: string
  duration?: number
  isDimmed: boolean
}) {
  const { open } = useAttachment()
  const [failed, setFailed] = React.useState<string>()
  const [iconSize, playSize] = useCSSVariable([
    "--density-24",
    "--density-icon-16",
  ])
  const { color } = useResolveClassNames("text-foreground")
  const isVideo = getAttachmentKind(file) === "video"
  const picture = file.thumbnail ?? (isVideo ? undefined : file.src)
  return (
    <View
      data-slot="media-grid-media"
      data-dimmed={isDimmed}
      // The button over it already says what it shows.
      accessible={!open}
      accessibilityRole={open ? undefined : "image"}
      accessibilityLabel={open ? undefined : label}
      className="cn-media-grid-media absolute inset-0 items-center justify-center"
    >
      {picture && failed !== picture ? (
        <Image
          source={{ uri: picture }}
          resizeMode="cover"
          onError={() => setFailed(picture)}
          className="absolute inset-0 size-full"
        />
      ) : isVideo ? null : (
        <ImageIcon aria-hidden size={parseNumber(iconSize, 24)} />
      )}
      {isVideo ? (
        <View
          data-slot="media-grid-play"
          aria-hidden
          className="cn-media-grid-play items-center justify-center"
        >
          <PlayIcon
            aria-hidden
            size={parseNumber(playSize, 16)}
            fill={typeof color === "string" ? color : "none"}
          />
        </View>
      ) : null}
      {isVideo && duration !== undefined ? (
        <View
          data-slot="media-grid-duration"
          className="cn-media-grid-duration absolute"
        >
          <Text className="cn-media-grid-duration-text">
            {formatVideoTime(duration)}
          </Text>
        </View>
      ) : null}
    </View>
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
