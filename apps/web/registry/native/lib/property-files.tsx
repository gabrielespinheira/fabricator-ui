import * as React from "react"
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  AudioLinesIcon,
  CircleAlertIcon,
  ExternalLinkIcon,
  FileIcon,
  ImageIcon,
  PaperclipIcon,
  PlusIcon,
  Trash2Icon,
  UploadIcon,
  VideoIcon,
} from "@fabricator-ui/icons-react-native"
import { cn } from "cn"
import { Image, Linking, Pressable, View } from "react-native"
import { SvgUri } from "react-native-svg"

import { usePropertyFile } from "@/registry/fabricator/shared/hooks/use-property-files"
import { usePropertyFormat } from "@/registry/fabricator/shared/hooks/use-property-format"
import { type PropertyLabels } from "@/registry/fabricator/shared/lib/property-labels"
import {
  getFileKind,
  getFileLimits,
  getFileLink,
  getFileSources,
  isImageFile,
  type PropertyFile,
  type PropertyFileKind,
  readPropertyFiles,
  splitFileName,
} from "@/registry/fabricator/shared/lib/property-model"
import {
  type PropertyDefinition,
  readTextSetting,
} from "@/registry/fabricator/shared/lib/property-types"
import { useMutedColor } from "@/registry/native/lib/property-marks"
import { AudioPlayer } from "@/registry/native/ui/audio-player"
import { Button } from "@/registry/native/ui/button"
import { Drawer, DrawerContent, DrawerTitle } from "@/registry/native/ui/drawer"
import { Input } from "@/registry/native/ui/input"
import { Spinner } from "@/registry/native/ui/spinner"
import { Text } from "@/registry/native/ui/text"
import { VideoPlayer } from "@/registry/native/ui/video-player"

// Files and pictures on a record. The app picks and stores them, which needs a
// native picker of its choice, and answers with their addresses.

/** Picks and stores files, and returns how to reach them. Throw to say why not. */
type PropertyFilesAdd = (
  property: PropertyDefinition
) => Promise<PropertyFile[]>

const fileKindNames = {
  image: "image",
  svg: "drawing",
  video: "video",
  audio: "audio",
  file: "file",
} as const satisfies Record<PropertyFileKind, keyof PropertyLabels>

/** Not a word, so it is the same in every language. */
const LINK_START = "https://"

const fileKindIcons: Record<PropertyFileKind, typeof FileIcon> = {
  image: ImageIcon,
  svg: ImageIcon,
  video: VideoIcon,
  audio: AudioLinesIcon,
  file: FileIcon,
}

/**
 * A picture that steps aside for an icon when its address doesn't load. A
 * video shows its thumbnail, and a drawing is drawn.
 */
function PropertyImage({
  file: saved,
  className,
}: {
  file: PropertyFile
  className?: string
}) {
  const { file, retry } = usePropertyFile(saved)
  const [failedUrl, setFailedUrl] = React.useState<string | null>(null)
  const muted = useMutedColor()
  const kind = getFileKind(file)
  const source = file.thumbnail ?? file.url
  const hasPicture =
    kind === "image" ||
    (kind === "svg" && !!file.thumbnail) ||
    (kind === "video" && !!file.thumbnail)
  // A link that ran out is asked for again, once. The icon stands in until
  // there is another one.
  function giveUp() {
    setFailedUrl(source ?? null)
    retry()
  }
  if (kind === "svg" && !file.thumbnail && source && failedUrl !== source)
    return (
      <View
        accessible={false}
        data-kind="svg"
        className={cn("cn-properties-file-drawing", className)}
      >
        <SvgUri uri={source} width="100%" height="100%" onError={giveUp} />
      </View>
    )
  if (!hasPicture || !source || failedUrl === source) {
    const Icon = fileKindIcons[kind]
    return <Icon size={16} color={muted} />
  }
  return (
    <Image
      alt=""
      accessible={false}
      source={{ uri: source }}
      resizeMode="cover"
      className={className}
      onError={giveUp}
    />
  )
}

/** A file's name trimmed in its stem, so it keeps its extension. */
function PropertyFileName({ name }: { name: string }) {
  const { stem, extension } = splitFileName(name)
  return (
    <View className="shrink flex-row">
      <Text numberOfLines={1} className="cn-properties-value-text shrink">
        {stem}
      </Text>
      {!!extension && (
        <Text className="cn-properties-value-text">{extension}</Text>
      )}
    </View>
  )
}

/** A file as a tile of one size: a picture shows itself, a sound its
 *  waveform and anything else a page, each over its extension. A list shows
 *  the name beside a small icon instead. */
function PropertyFileFace({
  property,
  file,
}: {
  property: PropertyDefinition
  file: PropertyFile
}) {
  const muted = useMutedColor()
  const isList = readTextSetting(property, "display") === "list"
  const kind = getFileKind(file)
  if (
    !isList &&
    (kind === "image" || kind === "svg" || (kind === "video" && file.thumbnail))
  )
    return <PropertyImage file={file} className="cn-properties-file-image" />
  if (!isList) {
    const Icon = fileKindIcons[kind]
    const extension = splitFileName(file.name).extension.slice(1)
    return (
      <View
        data-slot="properties-file-tile"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        className="cn-properties-file-tile items-center justify-center"
      >
        <Icon size={16} color={muted} />
        {!!extension && (
          <Text numberOfLines={1} className="cn-properties-file-extension">
            {extension.toUpperCase()}
          </Text>
        )}
      </View>
    )
  }
  return (
    <View className="cn-properties-file-chip shrink flex-row items-center">
      <PropertyImage file={file} className="cn-properties-file-mark" />
      <PropertyFileName name={file.name} />
    </View>
  )
}

/** The files at a glance: pictures in a row, or a count on a card. */
function PropertyThumbnails({
  property,
  value,
  variant,
}: {
  property: PropertyDefinition
  value: unknown
  variant: "row" | "card"
}) {
  const muted = useMutedColor()
  const { labels } = usePropertyFormat()
  const files = readPropertyFiles(value)
  if (variant === "card")
    return (
      <>
        <PaperclipIcon size={14} color={muted} />
        <Text
          data-variant="card"
          accessibilityLabel={`${files.length} ${labels.files}`}
          className="cn-properties-value-text"
        >
          {files.length}
        </Text>
      </>
    )
  return (
    <View
      data-slot="properties-files"
      className="cn-properties-files flex-row flex-wrap items-center"
    >
      {files.map((file) => (
        <View
          key={file.id}
          accessibilityLabel={file.name}
          className="cn-properties-file overflow-hidden"
        >
          <PropertyFileFace property={property} file={file} />
        </View>
      ))}
    </View>
  )
}

function PropertyFilesEditor({
  property,
  value,
  onValueChange,
  onFilesAdd,
}: {
  property: PropertyDefinition
  value: unknown
  onValueChange: (value: unknown) => void
  onFilesAdd?: PropertyFilesAdd
}) {
  const muted = useMutedColor()
  const { labels } = usePropertyFormat()
  const [openId, setOpenId] = React.useState<string | null>(null)
  const [isAdding, setIsAdding] = React.useState(false)
  const [isUploading, setIsUploading] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  // A slow upload lands on what the value is then, not on what it was.
  const latest = React.useRef(value)
  React.useEffect(() => {
    latest.current = value
  }, [value])
  const files = readPropertyFiles(value)
  const index = files.findIndex(({ id }) => id === openId)
  const opened = files[index] ?? null
  const { maxFiles } = getFileLimits(property)
  const isFull = maxFiles !== undefined && files.length >= maxFiles
  const cover = files.find(isImageFile)
  const { canLink, canAdd } = getFileSources(property, !!onFilesAdd)
  const noun =
    readTextSetting(property, "accept") === "images"
      ? labels.images
      : labels.files
  // With nothing to choose between, the button goes straight to the picker.
  const startAdding = () => (canLink ? setIsAdding(true) : void upload())

  function save(next: readonly PropertyFile[]) {
    latest.current = next
    onValueChange(next.length ? next : null)
  }
  async function upload() {
    if (!onFilesAdd) return
    setIsAdding(false)
    setError(null)
    setIsUploading(true)
    try {
      const added = await onFilesAdd(property)
      if (added.length) save([...readPropertyFiles(latest.current), ...added])
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : labels.uploadFailed)
    } finally {
      setIsUploading(false)
    }
  }

  return (
    <View
      data-slot="properties-files-editor"
      className="cn-properties-files-editor"
    >
      {files.length || isUploading ? (
        <View
          data-slot="properties-files"
          className="cn-properties-files flex-row flex-wrap items-center"
        >
          {files.map((file) => (
            <Pressable
              key={file.id}
              accessibilityRole="button"
              accessibilityLabel={file.name}
              className="cn-properties-file overflow-hidden"
              onPress={() => setOpenId(file.id)}
            >
              <PropertyFileFace property={property} file={file} />
            </Pressable>
          ))}
          {isUploading && (
            <View
              accessibilityLabel={labels.uploading(noun)}
              className="cn-properties-file cn-properties-upload items-center justify-center"
            >
              <Spinner />
            </View>
          )}
          {canAdd && !isFull && !isUploading && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={labels.addFilesTo(noun, property.name)}
              className="cn-properties-file cn-properties-file-add items-center justify-center"
              onPress={startAdding}
            >
              <PlusIcon size={16} color={muted} />
            </Pressable>
          )}
        </View>
      ) : canAdd ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${property.name}: ${labels.addFiles(noun)}`}
          className="cn-properties-trigger justify-center"
          onPress={startAdding}
        >
          <Text className="cn-properties-empty">{labels.addFiles(noun)}</Text>
        </Pressable>
      ) : null}
      {error && (
        <View className="cn-properties-upload-error flex-row items-center">
          <CircleAlertIcon size={14} />
          <Text
            accessibilityRole="alert"
            className="cn-properties-error flex-1"
          >
            {error}
          </Text>
          <Button size="xs" variant="ghost" onPress={() => void upload()}>
            {labels.tryAgain}
          </Button>
          <Button size="xs" variant="ghost" onPress={() => setError(null)}>
            {labels.dismiss}
          </Button>
        </View>
      )}
      <PropertyFileSheet
        file={opened}
        isCover={
          opened !== null &&
          opened === cover &&
          files.filter(isImageFile).length > 1
        }
        onClose={() => setOpenId(null)}
        onCover={
          opened && isImageFile(opened) && opened !== cover
            ? () => save([opened, ...files.filter((entry) => entry !== opened)])
            : undefined
        }
        onMove={(delta) => {
          if (!opened) return
          const next = [...files]
          next.splice(index, 1)
          next.splice(index + delta, 0, opened)
          save(next)
        }}
        canMoveBack={index > 0}
        canMoveForward={index >= 0 && index < files.length - 1}
        onRemove={() => save(files.filter((entry) => entry !== opened))}
      />
      <PropertyFileAddSheet
        open={isAdding}
        onOpenChange={setIsAdding}
        noun={noun}
        onUpload={onFilesAdd ? () => void upload() : undefined}
        onLink={(url) => save([...files, ...readPropertyFiles(url)])}
      />
    </View>
  )
}

/** One file: what it is, large enough to see, and what can be done with it. */
function PropertyFileSheet({
  file: saved,
  isCover,
  onClose,
  onCover,
  onMove,
  canMoveBack,
  canMoveForward,
  onRemove,
}: {
  file: PropertyFile | null
  /** Whether it is the picture cards show. */
  isCover: boolean
  onClose: () => void
  onCover?: () => void
  onMove: (delta: -1 | 1) => void
  canMoveBack: boolean
  canMoveForward: boolean
  onRemove: () => void
}) {
  return (
    <Drawer
      open={saved !== null}
      onOpenChange={(open) => {
        if (!open) onClose()
      }}
    >
      <DrawerContent>
        {saved && (
          <PropertyFileDetails
            file={saved}
            isCover={isCover}
            onClose={onClose}
            onCover={onCover}
            onMove={onMove}
            canMoveBack={canMoveBack}
            canMoveForward={canMoveForward}
            onRemove={onRemove}
          />
        )}
      </DrawerContent>
    </Drawer>
  )
}

function PropertyFileDetails({
  file: saved,
  isCover,
  onClose,
  onCover,
  onMove,
  canMoveBack,
  canMoveForward,
  onRemove,
}: Omit<React.ComponentProps<typeof PropertyFileSheet>, "file"> & {
  file: PropertyFile
}) {
  const { labels } = usePropertyFormat()
  const { file } = usePropertyFile(saved)
  const link = getFileLink(file)
  function choose(action: () => void) {
    onClose()
    action()
  }
  return (
    <View className="cn-properties-sheet">
      <DrawerTitle>{file.name}</DrawerTitle>
      <PropertyFilePreview file={saved} />
      <Text className="cn-properties-kind">
        {[
          isCover ? labels.cover : labels[fileKindNames[getFileKind(file)]],
          file.size === undefined ? null : labels.fileSize(file.size),
        ]
          .filter(Boolean)
          .join(" · ")}
      </Text>
      <View className="cn-properties-file-actions">
        {link && (
          <Button
            variant="ghost"
            className="cn-properties-sheet-row justify-start"
            onPress={() =>
              choose(() => void Linking.openURL(link).catch(onClose))
            }
          >
            <ExternalLinkIcon />
            {labels.openOriginal}
          </Button>
        )}
        {onCover && (
          <Button
            variant="ghost"
            className="cn-properties-sheet-row justify-start"
            onPress={() => choose(onCover)}
          >
            <ImageIcon />
            {labels.useAsCover}
          </Button>
        )}
        {canMoveBack && (
          <Button
            variant="ghost"
            className="cn-properties-sheet-row justify-start"
            onPress={() => choose(() => onMove(-1))}
          >
            <ArrowLeftIcon />
            {labels.moveBack}
          </Button>
        )}
        {canMoveForward && (
          <Button
            variant="ghost"
            className="cn-properties-sheet-row justify-start"
            onPress={() => choose(() => onMove(1))}
          >
            <ArrowRightIcon />
            {labels.moveForward}
          </Button>
        )}
        <Button
          variant="ghost"
          className="cn-properties-sheet-row justify-start"
          onPress={() => choose(onRemove)}
        >
          <Trash2Icon />
          {labels.remove}
        </Button>
      </View>
    </View>
  )
}

/** A file large enough to see, or a player for one that plays. */
function PropertyFilePreview({ file: saved }: { file: PropertyFile }) {
  const { file } = usePropertyFile(saved)
  const kind = getFileKind(file)
  if (kind === "video")
    return (
      <VideoPlayer
        variant="compact"
        src={file.url}
        poster={file.thumbnail}
        title={file.name}
        preload="metadata"
        className="cn-properties-file-player"
      />
    )
  if (kind === "audio")
    return (
      <View className="cn-properties-file-audio">
        <AudioPlayer
          variant="compact"
          src={file.url}
          title={file.name}
          preload="metadata"
        />
      </View>
    )
  if (kind === "image" || kind === "svg")
    return (
      <PropertyImage
        file={saved}
        className="cn-properties-file-preview w-full"
      />
    )
  return null
}

function PropertyFileAddSheet({
  open,
  onOpenChange,
  noun,
  onUpload,
  onLink,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  noun: string
  onUpload?: () => void
  onLink: (url: string) => void
}) {
  const { labels } = usePropertyFormat()
  const [hasBadLink, setHasBadLink] = React.useState(false)
  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent>
        <View className="cn-properties-sheet">
          <DrawerTitle>{labels.addFiles(noun)}</DrawerTitle>
          {onUpload && (
            <Button variant="outline" onPress={onUpload}>
              <UploadIcon />
              {labels.uploadFiles(noun)}
            </Button>
          )}
          <View className="cn-properties-form-field">
            <Text className="cn-properties-form-label">{labels.link}</Text>
            <Input
              accessibilityLabel={labels.linkToFile}
              aria-invalid={hasBadLink || undefined}
              autoCapitalize="none"
              keyboardType="url"
              placeholder={LINK_START}
              onChangeText={() => setHasBadLink(false)}
              onSubmitEditing={(event) => {
                const url = event.nativeEvent.text.trim()
                if (!/^https?:\/\/\S+$/i.test(url)) return setHasBadLink(true)
                onOpenChange(false)
                onLink(url)
              }}
            />
            {hasBadLink && (
              <Text accessibilityRole="alert" className="cn-properties-error">
                {labels.invalidUrl}
              </Text>
            )}
          </View>
        </View>
      </DrawerContent>
    </Drawer>
  )
}

export {
  PropertyFilesEditor,
  PropertyImage,
  PropertyThumbnails,
  type PropertyFilesAdd,
}
