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

import { formatFileSize } from "@/registry/fabricator/shared/lib/file-upload-model"
import {
  getFileKind,
  getFileLimits,
  getFileLink,
  isImageFile,
  readPropertyFiles,
  splitFileName,
  type PropertyFile,
  type PropertyFileKind,
} from "@/registry/fabricator/shared/lib/property-model"
import {
  readTextSetting,
  type PropertyDefinition,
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

const fileKindNames: Record<PropertyFileKind, string> = {
  image: "Image",
  svg: "SVG",
  video: "Video",
  audio: "Audio",
  file: "File",
}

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
  file,
  className,
}: {
  file: PropertyFile
  className?: string
}) {
  const [failedUrl, setFailedUrl] = React.useState<string | null>(null)
  const muted = useMutedColor()
  const kind = getFileKind(file)
  const source = file.thumbnail ?? file.url
  const hasPicture =
    kind === "image" ||
    (kind === "svg" && !!file.thumbnail) ||
    (kind === "video" && !!file.thumbnail)
  if (kind === "svg" && !file.thumbnail && failedUrl !== source)
    return (
      <View
        accessible={false}
        data-kind="svg"
        className={cn("cn-properties-file-drawing", className)}
      >
        <SvgUri
          uri={source}
          width="100%"
          height="100%"
          onError={() => setFailedUrl(source)}
        />
      </View>
    )
  if (!hasPicture || failedUrl === source) {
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
      onError={() => setFailedUrl(source)}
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
  const files = readPropertyFiles(value)
  if (variant === "card")
    return (
      <>
        <PaperclipIcon size={14} color={muted} />
        <Text data-variant="card" className="cn-properties-value-text">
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
  const opened = index < 0 ? null : files[index]
  const { maxFiles } = getFileLimits(property)
  const isFull = maxFiles !== undefined && files.length >= maxFiles
  const isImages = readTextSetting(property, "accept") === "images"
  const noun = isImages ? "images" : "files"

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
      setError(
        failure instanceof Error ? failure.message : "The upload failed."
      )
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
              accessibilityLabel="Uploading"
              className="cn-properties-file cn-properties-upload items-center justify-center"
            >
              <Spinner />
            </View>
          )}
          {!isFull && !isUploading && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Add ${noun} to ${property.name}`}
              className="cn-properties-file cn-properties-file-add items-center justify-center"
              onPress={() => setIsAdding(true)}
            >
              <PlusIcon size={16} color={muted} />
            </Pressable>
          )}
        </View>
      ) : (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${property.name}: Add ${noun}`}
          className="cn-properties-trigger justify-center"
          onPress={() => setIsAdding(true)}
        >
          <Text className="cn-properties-empty">Add {noun}</Text>
        </Pressable>
      )}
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
            Try again
          </Button>
        </View>
      )}
      <PropertyFileSheet
        file={opened}
        onClose={() => setOpenId(null)}
        onCover={
          opened && isImageFile(opened) && opened !== files.find(isImageFile)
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
  file,
  onClose,
  onCover,
  onMove,
  canMoveBack,
  canMoveForward,
  onRemove,
}: {
  file: PropertyFile | null
  onClose: () => void
  onCover?: () => void
  onMove: (delta: -1 | 1) => void
  canMoveBack: boolean
  canMoveForward: boolean
  onRemove: () => void
}) {
  const link = file ? getFileLink(file) : undefined
  function choose(action: () => void) {
    onClose()
    action()
  }
  return (
    <Drawer
      open={file !== null}
      onOpenChange={(open) => {
        if (!open) onClose()
      }}
    >
      <DrawerContent>
        {file && (
          <View className="cn-properties-sheet">
            <DrawerTitle>{file.name}</DrawerTitle>
            <PropertyFilePreview file={file} />
            <Text className="cn-properties-kind">
              {[
                fileKindNames[getFileKind(file)],
                file.size === undefined ? null : formatFileSize(file.size),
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
                  Open original
                </Button>
              )}
              {onCover && (
                <Button
                  variant="ghost"
                  className="cn-properties-sheet-row justify-start"
                  onPress={() => choose(onCover)}
                >
                  <ImageIcon />
                  Use as cover
                </Button>
              )}
              {canMoveBack && (
                <Button
                  variant="ghost"
                  className="cn-properties-sheet-row justify-start"
                  onPress={() => choose(() => onMove(-1))}
                >
                  <ArrowLeftIcon />
                  Move back
                </Button>
              )}
              {canMoveForward && (
                <Button
                  variant="ghost"
                  className="cn-properties-sheet-row justify-start"
                  onPress={() => choose(() => onMove(1))}
                >
                  <ArrowRightIcon />
                  Move forward
                </Button>
              )}
              <Button
                variant="ghost"
                className="cn-properties-sheet-row justify-start"
                onPress={() => choose(onRemove)}
              >
                <Trash2Icon />
                Remove
              </Button>
            </View>
          </View>
        )}
      </DrawerContent>
    </Drawer>
  )
}

/** A file large enough to see, or a player for one that plays. */
function PropertyFilePreview({ file }: { file: PropertyFile }) {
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
        file={file}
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
  const [hasBadLink, setHasBadLink] = React.useState(false)
  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent>
        <View className="cn-properties-sheet">
          <DrawerTitle>Add {noun}</DrawerTitle>
          {onUpload && (
            <Button variant="outline" onPress={onUpload}>
              <UploadIcon />
              Upload {noun}
            </Button>
          )}
          <View className="cn-properties-form-field">
            <Text className="cn-properties-form-label">Link</Text>
            <Input
              accessibilityLabel="Link to a file"
              aria-invalid={hasBadLink || undefined}
              autoCapitalize="none"
              keyboardType="url"
              placeholder="https://"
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
                Enter a web address.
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
