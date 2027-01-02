"use client"

// Files and pictures on a record. The app stores them and answers with their
// addresses; this draws them, takes new ones through File Upload's dropzone,
// a drop or paste on the row, or a link, and says what went wrong with the
// ones that didn't make it. Pressing one previews it: pictures and drawings
// larger, sound and video in their players.
import * as React from "react"
import { cn } from "cn"

import { usePropertyFile } from "@/registry/bases/__base__/hooks/use-property-files"
import { usePropertyFormat } from "@/registry/bases/__base__/hooks/use-property-format"
import {
  defer,
  useDeferred,
  usePreload,
} from "@/registry/bases/__base__/lib/deferred"
import { checkFiles } from "@/registry/bases/__base__/lib/file-upload-model"
import { type PropertyLabels } from "@/registry/bases/__base__/lib/property-labels"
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
} from "@/registry/bases/__base__/lib/property-model"
import {
  type PropertyDefinition,
  readTextSetting,
} from "@/registry/bases/__base__/lib/property-types"
import { Button } from "@/registry/bases/__base__/ui/button"
import {
  FileUpload,
  FileUploadDescription,
  FileUploadDropzone,
  FileUploadMedia,
  FileUploadTitle,
} from "@/registry/bases/__base__/ui/file-upload"
import { Input } from "@/registry/bases/__base__/ui/input"
import { ControlPopover } from "@/registry/bases/__base__/ui/property-controls"
import { Spinner } from "@/registry/bases/__base__/ui/spinner"
import { IconPlaceholder } from "@/app/(create)/components/icon-placeholder"

/** Stores files and returns how to reach them. Throw to say why it can't. */
type PropertyFilesAdd = (
  property: PropertyDefinition,
  files: File[]
) => Promise<PropertyFile[]>

/** The icon of a kind of file, where there is no picture of it. */
function PropertyFileKindIcon({ kind }: { kind: PropertyFileKind }) {
  switch (kind) {
    case "image":
    case "svg":
      return (
        <IconPlaceholder
          lucide="ImageIcon"
          tabler="IconPhoto"
          hugeicons="ImageIcon"
          phosphor="ImageIcon"
          remixicon="RiImageLine"
        />
      )
    case "video":
      return (
        <IconPlaceholder
          lucide="VideoIcon"
          tabler="IconVideo"
          hugeicons="Video01Icon"
          phosphor="VideoIcon"
          remixicon="RiVideoLine"
        />
      )
    case "audio":
      return (
        <IconPlaceholder
          lucide="AudioLinesIcon"
          tabler="IconWaveSine"
          hugeicons="AudioWave01Icon"
          phosphor="WaveformIcon"
          remixicon="RiSoundModuleLine"
        />
      )
    default:
      return (
        <IconPlaceholder
          lucide="FileIcon"
          tabler="IconFile"
          hugeicons="FileIcon"
          phosphor="FileIcon"
          remixicon="RiFileLine"
        />
      )
  }
}

const fileKindNames = {
  image: "image",
  svg: "drawing",
  video: "video",
  audio: "audio",
  file: "file",
} as const satisfies Record<PropertyFileKind, keyof PropertyLabels>

/** A picture that steps aside for an icon when its address doesn't load. */
function PropertyImage({
  file: saved,
  className,
}: {
  file: PropertyFile
  className?: string
}) {
  const { file, retry } = usePropertyFile(saved)
  const [failedUrl, setFailedUrl] = React.useState<string | null>(null)
  const kind = getFileKind(file)
  const source = file.thumbnail ?? file.url
  const hasPicture =
    kind === "image" || kind === "svg" || (!!file.thumbnail && kind === "video")
  if (!hasPicture || !source || failedUrl === source)
    return (
      <span
        data-slot="properties-file-icon"
        className={cn(
          "cn-properties-file-icon inline-flex items-center justify-center",
          className
        )}
      >
        <PropertyFileKindIcon kind={kind} />
      </span>
    )
  return (
    <img
      src={source}
      alt=""
      loading="lazy"
      decoding="async"
      draggable={false}
      data-kind={kind}
      className={cn(
        kind === "svg" ? "object-contain" : "object-cover",
        className
      )}
      onError={() => {
        // A link that ran out is asked for again, once. The icon stands in
        // until there is another one.
        setFailedUrl(source)
        retry()
      }}
    />
  )
}

/** A video's first frame, under a play mark, when it has no picture of its own. */
function PropertyVideoFrame({
  file: saved,
  className,
}: {
  file: PropertyFile
  className?: string
}) {
  const { file, retry } = usePropertyFile(saved)
  return (
    <span
      data-slot="properties-file-video"
      className={cn("cn-properties-file-video relative block", className)}
    >
      {file.thumbnail || !file.url ? (
        <PropertyImage file={saved} className="size-full" />
      ) : (
        <video
          key={file.url}
          src={`${file.url}#t=0.5`}
          preload="metadata"
          muted
          playsInline
          tabIndex={-1}
          aria-hidden="true"
          className="pointer-events-none size-full object-cover"
          onError={retry}
        />
      )}
      <span
        aria-hidden="true"
        className="cn-properties-file-play absolute inset-0 m-auto flex items-center justify-center"
      >
        <svg viewBox="0 0 12 12" fill="currentColor">
          <path d="M3.5 2.2v7.6a.6.6 0 0 0 .9.5l6.1-3.8a.6.6 0 0 0 0-1L4.4 1.7a.6.6 0 0 0-.9.5Z" />
        </svg>
      </span>
    </span>
  )
}

/** The files at a glance: pictures in a row, the rest counted. */
function PropertyThumbnails({
  property,
  value,
  variant,
}: {
  property: PropertyDefinition
  value: unknown
  variant: "row" | "card"
}) {
  const { labels } = usePropertyFormat()
  const files = readPropertyFiles(value)
  if (variant === "card")
    return (
      <span className="cn-properties-number inline-flex items-center tabular-nums">
        <IconPlaceholder
          lucide="PaperclipIcon"
          tabler="IconPaperclip"
          hugeicons="Attachment01Icon"
          phosphor="PaperclipIcon"
          remixicon="RiAttachment2"
        />
        {files.length}
        <span className="sr-only"> {labels.files}</span>
      </span>
    )
  return (
    <ul
      aria-label={property.name}
      data-slot="properties-files"
      data-display={readTextSetting(property, "display")}
      className="cn-properties-files flex list-none flex-wrap"
    >
      {files.map((file) => (
        <li
          key={file.id}
          title={file.name}
          className="cn-properties-file relative flex min-w-0 items-center overflow-hidden"
        >
          <PropertyFileFace property={property} file={file} />
        </li>
      ))}
    </ul>
  )
}

/** A file's name trimmed in its stem, so it keeps its extension. */
function PropertyFileName({ name }: { name: string }) {
  const { stem, extension } = splitFileName(name)
  return (
    <span data-slot="properties-file-name" className="flex min-w-0">
      <span className="truncate">{stem}</span>
      {extension && <span className="shrink-0">{extension}</span>}
    </span>
  )
}

/** A file as a tile of one size: a picture shows itself, a sound its
 *  waveform and anything else a page, each over its extension. A list shows
 *  the name and size beside a small icon instead. */
function PropertyFileFace({
  property,
  file,
}: {
  property: PropertyDefinition
  file: PropertyFile
}) {
  const { labels } = usePropertyFormat()
  const isList = readTextSetting(property, "display") === "list"
  const kind = getFileKind(file)
  if (!isList && (kind === "image" || kind === "svg"))
    return (
      <>
        <PropertyImage file={file} className="cn-properties-file-image" />
        <span className="sr-only">{file.name}</span>
      </>
    )
  if (!isList && kind === "video")
    return (
      <>
        <PropertyVideoFrame file={file} className="cn-properties-file-image" />
        <span className="sr-only">{file.name}</span>
      </>
    )
  if (!isList) {
    const extension = splitFileName(file.name).extension.slice(1)
    return (
      <span
        data-slot="properties-file-tile"
        data-kind={kind}
        className="cn-properties-file-tile flex flex-col items-center justify-center"
      >
        <span
          aria-hidden="true"
          className="cn-properties-file-icon inline-flex items-center justify-center"
        >
          <PropertyFileKindIcon kind={kind} />
        </span>
        {extension && (
          <span aria-hidden="true" className="cn-properties-file-extension">
            {extension}
          </span>
        )}
        <span className="sr-only">{file.name}</span>
      </span>
    )
  }
  return (
    <span className="cn-properties-file-chip flex min-w-0 items-center">
      <PropertyImage file={file} className="cn-properties-file-mark shrink-0" />
      <PropertyFileName name={file.name} />
      {file.size !== undefined && (
        <span className="cn-properties-file-size shrink-0 tabular-nums">
          {labels.fileSize(file.size)}
        </span>
      )}
    </span>
  )
}

type PropertyUpload = {
  id: string
  file: File
  /** A local picture of it, while the real one is on its way. */
  preview?: string
  error?: string
}

/** Not a word, so it is the same in every language. */
const LINK_START = "https://"

const rejectionReasons = {
  type: "wrongType",
  size: "tooLarge",
  count: "tooMany",
} as const satisfies Record<string, keyof PropertyLabels>

/** The uploads under way. Each saves as it lands, whatever order that is. */
function usePropertyUploads({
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
  const { labels } = usePropertyFormat()
  const [uploads, setUploads] = React.useState<readonly PropertyUpload[]>([])
  const [rejected, setRejected] = React.useState<string | null>(null)
  // Two uploads can land before a render, so both read the value from here.
  const latest = React.useRef(value)
  React.useEffect(() => {
    latest.current = value
  }, [value])

  function save(files: readonly PropertyFile[]) {
    latest.current = files
    onValueChange(files.length ? files : null)
  }

  async function send(upload: PropertyUpload) {
    if (!onFilesAdd) return
    setUploads((list) => [
      ...list.filter(({ id }) => id !== upload.id),
      { ...upload, error: undefined },
    ])
    try {
      const added = await onFilesAdd(property, [upload.file])
      save([...readPropertyFiles(latest.current), ...added])
      setUploads((list) => list.filter(({ id }) => id !== upload.id))
      if (upload.preview) URL.revokeObjectURL(upload.preview)
    } catch (failure) {
      const error =
        failure instanceof Error ? failure.message : labels.uploadFailed
      setUploads((list) =>
        list.map((entry) =>
          entry.id === upload.id ? { ...entry, error } : entry
        )
      )
    }
  }

  function add(files: readonly File[]) {
    if (!onFilesAdd || !files.length) return
    const waiting = uploads.filter(({ error }) => !error).length
    const { accepted, rejected: refused } = checkFiles(files, {
      ...getFileLimits(property),
      existingCount: readPropertyFiles(latest.current).length + waiting,
    })
    const [first] = refused
    setRejected(
      first ? labels[rejectionReasons[first.reason]](first.file.name) : null
    )
    for (const file of accepted)
      void send({
        id: crypto.randomUUID(),
        file,
        preview: file.type.startsWith("image/")
          ? URL.createObjectURL(file)
          : undefined,
      })
  }

  return {
    uploads,
    rejected,
    add,
    save,
    retry: (upload: PropertyUpload) => void send(upload),
    dismiss: (upload: PropertyUpload) => {
      if (upload.preview) URL.revokeObjectURL(upload.preview)
      setUploads((list) => list.filter(({ id }) => id !== upload.id))
    },
  }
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
  const { labels } = usePropertyFormat()
  const [isOver, setIsOver] = React.useState(false)
  const files = readPropertyFiles(value)
  const { uploads, rejected, add, save, retry, dismiss } = usePropertyUploads({
    property,
    value,
    onValueChange,
    onFilesAdd,
  })
  const { maxFiles } = getFileLimits(property)
  const isFull = maxFiles !== undefined && files.length >= maxFiles
  const cover = files.find(isImageFile)
  const { canLink, canAdd } = getFileSources(property, !!onFilesAdd)
  const canDrop = !!onFilesAdd && !isFull
  const isDroppable = (event: React.DragEvent) =>
    canDrop && event.dataTransfer.types.includes("Files")

  return (
    <div
      data-slot="properties-files-editor"
      data-over={isOver || undefined}
      className="cn-properties-files-editor flex min-w-0 flex-col"
      onDragEnter={(event) => {
        if (!isDroppable(event)) return
        event.preventDefault()
        setIsOver(true)
      }}
      onDragOver={(event) => {
        if (!isDroppable(event)) return
        event.preventDefault()
        event.dataTransfer.dropEffect = "copy"
      }}
      onDragLeave={(event) => {
        const next = event.relatedTarget
        if (next instanceof Node && event.currentTarget.contains(next)) return
        setIsOver(false)
      }}
      onDrop={(event) => {
        if (!isDroppable(event)) return
        event.preventDefault()
        setIsOver(false)
        add([...event.dataTransfer.files])
      }}
      onPaste={(event) => {
        if (!canDrop || !event.clipboardData.files.length) return
        event.preventDefault()
        add([...event.clipboardData.files])
      }}
    >
      <ul
        aria-label={property.name}
        data-slot="properties-files"
        data-display={readTextSetting(property, "display")}
        className="cn-properties-files flex list-none flex-wrap"
      >
        {files.map((file, index) => (
          <li
            key={file.id}
            className="cn-properties-file relative flex min-w-0 items-center overflow-hidden"
          >
            <PropertyFileMenu
              property={property}
              file={file}
              isCover={file === cover && files.filter(isImageFile).length > 1}
              onCover={
                isImageFile(file) && file !== cover
                  ? () =>
                      save([file, ...files.filter(({ id }) => id !== file.id)])
                  : undefined
              }
              onMove={(delta) => {
                const next = [...files]
                next.splice(index, 1)
                next.splice(index + delta, 0, file)
                save(next)
              }}
              canMoveBack={index > 0}
              canMoveForward={index < files.length - 1}
              onRemove={() => save(files.filter(({ id }) => id !== file.id))}
            />
          </li>
        ))}
        {uploads.map((upload) => (
          <li
            key={upload.id}
            data-failed={upload.error ? true : undefined}
            className="cn-properties-file cn-properties-upload relative flex min-w-0 items-center overflow-hidden"
          >
            {upload.preview && (
              <img
                src={upload.preview}
                alt=""
                decoding="async"
                className="cn-properties-upload-image size-full object-cover"
              />
            )}
            <span
              role="status"
              className="cn-properties-upload-state absolute inset-0 flex items-center justify-center"
            >
              {upload.error ? (
                <IconPlaceholder
                  lucide="CircleAlertIcon"
                  tabler="IconExclamationCircle"
                  hugeicons="AlertCircleIcon"
                  phosphor="WarningCircleIcon"
                  remixicon="RiErrorWarningLine"
                />
              ) : (
                <Spinner aria-hidden="true" />
              )}
              <span className="sr-only">
                {upload.error
                  ? labels.didNotUpload(upload.file.name)
                  : labels.uploading(upload.file.name)}
              </span>
            </span>
          </li>
        ))}
        {canAdd && !isFull && (
          <li className="cn-properties-file-add-item flex min-w-0">
            <PropertyFileAdd
              property={property}
              isEmpty={!files.length && !uploads.length}
              onFiles={onFilesAdd ? add : undefined}
              onLink={
                canLink
                  ? (url) => save([...files, ...readPropertyFiles(url)])
                  : undefined
              }
            />
          </li>
        )}
      </ul>
      {uploads
        .filter(({ error }) => error)
        .map((upload) => (
          <p
            key={upload.id}
            role="alert"
            className="cn-properties-error cn-properties-upload-error flex min-w-0 items-center"
          >
            <span className="flex min-w-0 flex-1">
              <PropertyFileName name={upload.file.name} />
              <span className="shrink-0">: {upload.error}</span>
            </span>
            <Button size="xs" variant="ghost" onClick={() => retry(upload)}>
              {labels.tryAgain}
            </Button>
            <Button size="xs" variant="ghost" onClick={() => dismiss(upload)}>
              {labels.dismiss}
            </Button>
          </p>
        ))}
      {rejected && (
        <p role="alert" className="cn-properties-error">
          {rejected}
        </p>
      )}
    </div>
  )
}

const videoPlayerFile = defer(
  () => import("@/registry/bases/__base__/ui/video-player")
)
const audioPlayerFile = defer(
  () => import("@/registry/bases/__base__/ui/audio-player")
)

/** One file: what it is, large enough to see, and what can be done with it. */
function PropertyFileMenu({
  property,
  file: saved,
  isCover,
  canMoveBack,
  canMoveForward,
  onCover,
  onMove,
  onRemove,
}: {
  property: PropertyDefinition
  file: PropertyFile
  isCover: boolean
  canMoveBack: boolean
  canMoveForward: boolean
  onCover?: () => void
  onMove: (delta: -1 | 1) => void
  onRemove: () => void
}) {
  const { labels } = usePropertyFormat()
  const { file } = usePropertyFile(saved)
  const [open, setOpen] = React.useState(false)
  const link = getFileLink(file)
  const kind = getFileKind(file)
  const isVideo = kind === "video"
  const isAudio = kind === "audio"
  usePreload(videoPlayerFile, isVideo)
  usePreload(audioPlayerFile, isAudio)
  const video = useDeferred(videoPlayerFile, open && isVideo)
  const audio = useDeferred(audioPlayerFile, open && isAudio)
  const isReady = (!isVideo || video !== null) && (!isAudio || audio !== null)
  function choose(action: () => void) {
    setOpen(false)
    action()
  }
  return (
    <ControlPopover
      label={file.name}
      triggerLabel={null}
      open={open && isReady}
      onOpenChange={setOpen}
      isRaised
      layout={isVideo || isAudio ? "media" : "file"}
      tooltip={
        readTextSetting(property, "display") === "list" ? undefined : file.name
      }
      className="cn-properties-file-trigger"
      trigger={<PropertyFileFace property={property} file={saved} />}
    >
      {(kind === "image" || kind === "svg") && (
        <PropertyImage
          file={saved}
          className={cn(
            "cn-properties-file-preview",
            kind === "svg" && "cn-properties-file-drawing"
          )}
        />
      )}
      {isVideo && video && (
        <video.VideoPlayer
          src={file.url}
          poster={file.thumbnail}
          title={file.name}
          variant="compact"
          className="cn-properties-file-player"
        />
      )}
      {isAudio && audio && (
        <div className="cn-properties-file-audio">
          <audio.AudioPlayer
            src={file.url}
            title={file.name}
            variant="compact"
            className="cn-properties-file-player"
          />
        </div>
      )}
      <div className="cn-properties-file-caption flex min-w-0 flex-col">
        <PropertyFileName name={file.name} />
        <span className="cn-properties-kind">
          {[
            isCover ? labels.cover : labels[fileKindNames[kind]],
            file.size === undefined ? null : labels.fileSize(file.size),
          ]
            .filter(Boolean)
            .join(" · ")}
        </span>
      </div>
      <div className="cn-properties-file-actions flex flex-col">
        {link && (
          <a
            href={link}
            target="_blank"
            rel="noreferrer"
            className="cn-properties-action flex items-center"
          >
            <IconPlaceholder
              lucide="ExternalLinkIcon"
              tabler="IconExternalLink"
              hugeicons="LinkSquare02Icon"
              phosphor="ArrowSquareOutIcon"
              remixicon="RiExternalLinkLine"
            />
            {labels.openOriginal}
          </a>
        )}
        {onCover && (
          <Button
            variant="ghost"
            className="cn-properties-action w-full"
            onClick={() => choose(onCover)}
          >
            <IconPlaceholder
              lucide="ImageIcon"
              tabler="IconPhoto"
              hugeicons="ImageIcon"
              phosphor="ImageIcon"
              remixicon="RiImageLine"
            />
            {labels.useAsCover}
          </Button>
        )}
        {canMoveBack && (
          <Button
            variant="ghost"
            className="cn-properties-action w-full"
            onClick={() => choose(() => onMove(-1))}
          >
            <IconPlaceholder
              lucide="ArrowLeftIcon"
              tabler="IconArrowLeft"
              hugeicons="ArrowLeft01Icon"
              phosphor="ArrowLeftIcon"
              remixicon="RiArrowLeftLine"
            />
            {labels.moveBack}
          </Button>
        )}
        {canMoveForward && (
          <Button
            variant="ghost"
            className="cn-properties-action w-full"
            onClick={() => choose(() => onMove(1))}
          >
            <IconPlaceholder
              lucide="ArrowRightIcon"
              tabler="IconArrowRight"
              hugeicons="ArrowRight02Icon"
              phosphor="ArrowRightIcon"
              remixicon="RiArrowRightLine"
            />
            {labels.moveForward}
          </Button>
        )}
        <Button
          variant="ghost"
          data-destructive=""
          className="cn-properties-action w-full"
          onClick={() => choose(onRemove)}
        >
          <IconPlaceholder
            lucide="Trash2Icon"
            tabler="IconTrash"
            hugeicons="Delete02Icon"
            phosphor="TrashIcon"
            remixicon="RiDeleteBinLine"
          />
          {labels.remove}
        </Button>
      </div>
    </ControlPopover>
  )
}

function PropertyFileAdd({
  property,
  isEmpty,
  onFiles,
  onLink,
}: {
  property: PropertyDefinition
  isEmpty: boolean
  onFiles?: (files: File[]) => void
  onLink?: (url: string) => void
}) {
  const { labels } = usePropertyFormat()
  const [open, setOpen] = React.useState(false)
  const [hasBadLink, setHasBadLink] = React.useState(false)
  const errorId = React.useId()
  const { accept, maxFiles, maxSize } = getFileLimits(property)
  const noun =
    readTextSetting(property, "accept") === "images"
      ? labels.images
      : labels.files
  const multiple = maxFiles !== 1

  function addLink(input: HTMLInputElement) {
    const url = input.value.trim()
    if (!url) return
    if (!/^https?:\/\/\S+$/i.test(url)) return setHasBadLink(true)
    setHasBadLink(false)
    setOpen(false)
    onLink?.(url)
  }

  return (
    <ControlPopover
      label={labels.addFiles(noun)}
      triggerLabel={isEmpty ? null : labels.addFilesTo(noun, property.name)}
      tooltip={isEmpty ? undefined : labels.addFiles(noun)}
      open={open}
      onOpenChange={setOpen}
      isRaised
      layout="form"
      className={
        isEmpty
          ? cn("cn-properties-trigger")
          : cn("cn-properties-trigger cn-properties-file-add")
      }
      trigger={
        isEmpty ? (
          <span
            className="cn-properties-value inline-flex items-center"
            data-empty=""
          >
            <span className="sr-only">{property.name}: </span>
            {labels.addFiles(noun)}
          </span>
        ) : (
          <IconPlaceholder
            lucide="PlusIcon"
            tabler="IconPlus"
            hugeicons="PlusSignIcon"
            phosphor="PlusIcon"
            remixicon="RiAddLine"
          />
        )
      }
    >
      <div className="cn-properties-form flex flex-col">
        {onFiles && (
          // The list checks the limits itself, with the files already on the
          // row counted, so turned-away files go to it too and it says why.
          <FileUpload
            value={[]}
            accept={accept}
            multiple={multiple}
            className="cn-properties-uploader"
            onValueChange={(picked) => {
              if (!picked.length) return
              setOpen(false)
              onFiles(picked)
            }}
            onFileReject={(rejections) => {
              setOpen(false)
              onFiles(rejections.map(({ file }) => file))
            }}
          >
            <FileUploadDropzone className="cn-properties-dropzone">
              <FileUploadMedia />
              <FileUploadTitle>
                {labels.dropFiles(noun)}{" "}
                <span className="underline">{labels.browse}</span>
              </FileUploadTitle>
              <FileUploadDescription>
                {labels.fileRules({ accept, maxSize, maxFiles, multiple })}
              </FileUploadDescription>
            </FileUploadDropzone>
          </FileUpload>
        )}
        {onLink && (
          <div className="cn-properties-form-field flex flex-col">
            <span className="cn-properties-form-label">{labels.link}</span>
            <Input
              type="url"
              inputMode="url"
              aria-label={labels.linkToFile}
              aria-invalid={hasBadLink || undefined}
              aria-describedby={hasBadLink ? errorId : undefined}
              placeholder={LINK_START}
              onChange={() => setHasBadLink(false)}
              onKeyDown={(event) => {
                if (event.key !== "Enter") return
                event.preventDefault()
                addLink(event.currentTarget)
              }}
              onBlur={(event) => addLink(event.currentTarget)}
            />
            {hasBadLink && (
              <p id={errorId} role="alert" className="cn-properties-error">
                {labels.invalidUrl}
              </p>
            )}
          </div>
        )}
      </div>
    </ControlPopover>
  )
}

export {
  PropertyFilesEditor,
  PropertyImage,
  PropertyThumbnails,
  type PropertyFilesAdd,
}
