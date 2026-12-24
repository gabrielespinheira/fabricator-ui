"use client"

import * as React from "react"
import { cn } from "cn"
// A file picker with a drop zone, built on a real <input type="file"> that
// stays out of sight: the drop zone and the trigger open it, drops go
// through the same checks, and its FileList follows the picked files so a
// form posts them. With `onUpload` the root runs each accepted file's upload
// and tracks its progress; FileUploadArea shows all of it inside one box of
// a fixed height.

import {
  checkFiles,
  createFileUploadState,
  describeFileError,
  describeFileRules,
  describeUploadEvent,
  describeUploadSummary,
  type FileRejection as SharedFileRejection,
  type FileRejectionReason,
  type FileRules,
  type FileUploadError as SharedFileUploadError,
  type FileUploadErrorReason,
  type FileUploadHandler,
  fileUploadReducer,
  type FileUploadRejected,
  type FileUploadStatus,
  type FileUploadSummary,
  formatFileSize,
  getFileUpload,
  isFileTypeAccepted,
  runFileUpload,
  summarizeUploads,
} from "@/registry/bases/__base__/lib/file-upload-model"
import { getScrollBehavior } from "@/registry/bases/__base__/lib/motion-policy"
import {
  Attachment,
  AttachmentMedia,
} from "@/registry/bases/__base__/ui/attachment"
import {
  type Button,
  buttonVariants,
} from "@/registry/bases/__base__/ui/button"
import { IconPlaceholder } from "@/app/(create)/components/icon-placeholder"

type FileRejection = SharedFileRejection<File>
type FileUploadError = SharedFileUploadError<File>
type FileUploadRejection = FileUploadRejected<File>
type FileUploadProgress = ReturnType<typeof getFileUpload<File>>

function useControllable<T>(
  controlled: T | undefined,
  defaultValue: T,
  onChange?: (value: T) => void
) {
  const [uncontrolled, setUncontrolled] = React.useState(defaultValue)
  const isControlled = controlled !== undefined
  const value = isControlled ? controlled : uncontrolled
  const setValue = React.useCallback(
    (next: T) => {
      if (!isControlled) setUncontrolled(next)
      onChange?.(next)
    },
    [isControlled, onChange]
  )
  return [value, setValue] as const
}

type FileUploadContextValue = {
  files: File[]
  addFiles: (files: readonly File[]) => void
  /** With `moveFocus`, focus goes to the next row's delete button (or the zone). */
  removeFile: (file: File, options?: { moveFocus?: boolean }) => void
  clearFiles: () => void
  openPicker: () => void
  isDisabled: boolean
  isDragging: boolean
  setDragging: (isDragging: boolean) => void
  multiple: boolean
  /** A file's upload: `idle`, `uploading`, `success` or `error`, with progress. */
  getUpload: (file: File) => FileUploadProgress
  /** Starts a failed file's upload again. */
  retryFile: (file: File) => void
  /** The files the last pick or drop turned away. */
  rejections: FileUploadRejection[]
  /** Clears one rejection, or all of them without an id. */
  dismissRejection: (id?: string, options?: { moveFocus?: boolean }) => void
  /** Counts of each status, and the running uploads' mean progress. */
  summary: FileUploadSummary
  /** The checks, for wording hints and errors. */
  rules: FileRules
  /** Whether another file fits under `maxFiles`. */
  canAddMore: boolean
}

const FileUploadContext = React.createContext<FileUploadContextValue | null>(
  null
)

/** The picked files and the picker's actions, for parts of your own. */
function useFileUpload() {
  const context = React.useContext(FileUploadContext)
  if (!context) {
    throw new Error("useFileUpload must be used within <FileUpload>.")
  }
  return context
}

const NO_FILES: File[] = []

type FileUploadProps = Omit<
  React.ComponentProps<"div">,
  "defaultValue" | "onChange" | "onError"
> & {
  /** The picked files. Controlled. */
  value?: File[]
  defaultValue?: File[]
  onValueChange?: (files: File[]) => void
  /** Called with the files a pick or drop turned away, and why. */
  onFileReject?: (rejections: FileRejection[]) => void
  /** The `accept` attribute: `image/*`, `application/pdf`, `.md`… */
  accept?: string
  /** Keeps a list. Without it, a new file replaces the one picked. */
  multiple?: boolean
  /** Largest size in bytes. */
  maxSize?: number
  /** Most files in the list (with `multiple`). */
  maxFiles?: number
  disabled?: boolean
  /** Posts the files with a form under this name. */
  name?: string
  /** The hidden input's id, for a `<label htmlFor>`. */
  inputId?: string
  /**
   * Uploads one accepted file. Report progress (0 to 100) through
   * `onProgress`; resolve when it's stored, throw to fail it. `signal`
   * aborts when the file is removed or replaced.
   */
  onUpload?: FileUploadHandler<File>
  /** Called with each file whose upload resolved, and what it resolved with. */
  onUploadComplete?: (file: File, result: unknown) => void
  /** Called for each file turned away (`type`, `size`, `count`) or failed (`upload`). */
  onError?: (error: FileUploadError) => void
}

const FOCUS_ROW_ACTIONS =
  "[data-slot=file-upload-item-delete], [data-slot=file-upload-chip-remove], [data-slot=file-upload-area-remove]"
const FOCUS_OPENERS =
  "[data-slot=file-upload-area-browse], [data-slot=file-upload-area-add], [data-slot=file-upload-area-replace], [data-slot=file-upload-field-browse], [data-slot=file-upload-dropzone], [data-slot=file-upload-trigger]"

/**
 * Where the focused remove button sits among the rows' remove buttons, so
 * focus can go to the row that takes its place. Each layout orders its rows
 * its own way, so the DOM is the record; `fallback` covers a removal made
 * without focus on a row.
 */
function focusedRowAction(root: HTMLElement | null, fallback: number) {
  if (!root) return fallback
  const buttons = Array.from(
    root.querySelectorAll<HTMLElement>(FOCUS_ROW_ACTIONS)
  )
  const index = buttons.indexOf(document.activeElement as HTMLElement)
  return index >= 0 ? index : Math.max(0, fallback)
}

/** The latest value of a prop, for callbacks that outlive a render. */
function useLatest<T>(value: T) {
  const ref = React.useRef(value)
  React.useLayoutEffect(() => {
    ref.current = value
  })
  return ref
}

function FileUpload({
  className,
  value: valueProp,
  defaultValue = NO_FILES,
  onValueChange,
  onFileReject,
  accept,
  multiple = false,
  maxSize,
  maxFiles,
  disabled = false,
  name,
  inputId,
  onUpload,
  onUploadComplete,
  onError,
  children,
  ref,
  ...props
}: FileUploadProps) {
  const [files, setFiles] = useControllable(
    valueProp,
    defaultValue,
    onValueChange
  )
  const [isDragging, setDragging] = React.useState(false)
  const [uploads, dispatch] = React.useReducer(
    fileUploadReducer<File>,
    undefined,
    createFileUploadState<File>
  )
  const [announcement, setAnnouncement] = React.useState("")
  const inputRef = React.useRef<HTMLInputElement>(null)
  const rootRef = React.useRef<HTMLDivElement>(null)
  const pendingFocusIndexRef = React.useRef<number | null>(null)
  const cancelsRef = React.useRef(new Map<File, () => void>())
  const latest = useLatest({ onUpload, onUploadComplete, onError })
  const rules = React.useMemo<FileRules>(
    () => ({ accept, maxSize, maxFiles: multiple ? maxFiles : 1, multiple }),
    [accept, maxFiles, maxSize, multiple]
  )

  // A trailing no-break space makes a repeated message a new one, so a
  // screen reader reads it again.
  const announce = React.useCallback((message: string) => {
    if (!message) return
    setAnnouncement((previous) =>
      previous === message ? `${message}\u00a0` : message
    )
  }, [])

  const cancelUpload = React.useCallback((file: File) => {
    cancelsRef.current.get(file)?.()
    cancelsRef.current.delete(file)
  }, [])

  const startUpload = React.useCallback(
    (file: File) => {
      const upload = latest.current.onUpload
      if (!upload) return
      cancelUpload(file)
      const run = runFileUpload(file, upload, {
        dispatch,
        onSuccess: (done, result) => {
          cancelsRef.current.delete(done)
          announce(describeUploadEvent({ type: "success", file: done }))
          latest.current.onUploadComplete?.(done, result)
        },
        onError: (error) => {
          cancelsRef.current.delete(error.file)
          announce(
            describeUploadEvent({
              type: "error",
              file: error.file,
              message: error.message,
            })
          )
          latest.current.onError?.(error)
        },
      })
      cancelsRef.current.set(file, run.cancel)
    },
    [announce, cancelUpload, latest]
  )

  const addFiles = React.useCallback(
    (incoming: readonly File[]) => {
      if (disabled || incoming.length === 0) return
      const { accepted, rejected } = checkFiles(incoming, {
        accept,
        maxSize,
        maxFiles: multiple ? maxFiles : 1,
        existingCount: multiple ? files.length : 0,
      })
      if (accepted.length > 0) {
        if (!multiple) files.forEach(cancelUpload)
        setFiles(multiple ? [...files, ...accepted] : accepted)
      }
      dispatch({ type: "reject", rejections: rejected })
      if (rejected.length > 0) {
        onFileReject?.(rejected)
        for (const { file, reason } of rejected) {
          latest.current.onError?.({
            file,
            reason,
            message: describeFileError(reason, rules),
          })
        }
      }
      announce(
        [
          accepted.length > 0 &&
            describeUploadEvent({ type: "add", files: accepted }),
          rejected.length > 0 &&
            describeUploadEvent({
              type: "reject",
              rejections: rejected,
              rules,
            }),
        ]
          .filter(Boolean)
          .join(". ")
      )
      accepted.forEach(startUpload)
    },
    [
      accept,
      announce,
      cancelUpload,
      disabled,
      files,
      latest,
      maxFiles,
      maxSize,
      multiple,
      onFileReject,
      rules,
      setFiles,
      startUpload,
    ]
  )

  const removeFile = React.useCallback(
    (file: File, { moveFocus = false }: { moveFocus?: boolean } = {}) => {
      if (moveFocus) {
        pendingFocusIndexRef.current = focusedRowAction(
          rootRef.current,
          files.indexOf(file)
        )
      }
      cancelUpload(file)
      dispatch({ type: "remove", file })
      setFiles(files.filter((picked) => picked !== file))
      announce(describeUploadEvent({ type: "remove", file }))
    },
    [announce, cancelUpload, files, setFiles]
  )

  const dismissRejection = React.useCallback(
    (id?: string, { moveFocus = false }: { moveFocus?: boolean } = {}) => {
      if (moveFocus && id !== undefined) {
        pendingFocusIndexRef.current = focusedRowAction(
          rootRef.current,
          uploads.rejected.findIndex((entry) => entry.id === id)
        )
      }
      dispatch({ type: "dismiss", id })
    },
    [uploads.rejected]
  )

  // A removed row takes its focused delete button with it: hand focus to the
  // row that took its place, the one before it, or whatever opens the picker.
  React.useLayoutEffect(() => {
    const index = pendingFocusIndexRef.current
    const root = rootRef.current
    if (index === null || !root) return
    pendingFocusIndexRef.current = null
    const buttons = root.querySelectorAll<HTMLElement>(FOCUS_ROW_ACTIONS)
    const target =
      buttons[Math.min(index, buttons.length - 1)] ??
      root.querySelector<HTMLElement>(FOCUS_OPENERS)
    target?.focus()
  }, [files, uploads.rejected])

  // Files that left the list (a controlled value changed, or a single file
  // was replaced) stop uploading and drop their progress.
  React.useEffect(() => {
    dispatch({ type: "sync", files })
    for (const file of cancelsRef.current.keys()) {
      if (!files.includes(file)) cancelUpload(file)
    }
  }, [cancelUpload, files])

  React.useEffect(() => {
    const cancels = cancelsRef.current
    return () => {
      for (const cancel of cancels.values()) cancel()
      cancels.clear()
    }
  }, [])

  const clearFiles = React.useCallback(() => {
    files.forEach(cancelUpload)
    dispatch({ type: "dismiss" })
    setFiles([])
  }, [cancelUpload, files, setFiles])

  const openPicker = React.useCallback(() => {
    if (!disabled) inputRef.current?.click()
  }, [disabled])

  // The input's own FileList is cleared after every pick (so picking the same
  // file again still fires), then set to the list, so a form posts what the
  // person sees.
  React.useEffect(() => {
    const input = inputRef.current
    if (!input || !name || typeof DataTransfer === "undefined") return
    const transfer = new DataTransfer()
    for (const file of files) transfer.items.add(file)
    input.files = transfer.files
  }, [files, name])

  const getUpload = React.useCallback(
    (file: File) => getFileUpload(uploads, file),
    [uploads]
  )
  const summary = React.useMemo(
    () => summarizeUploads(files, uploads),
    [files, uploads]
  )
  const canAddMore =
    !multiple || maxFiles === undefined || files.length < maxFiles

  const context = React.useMemo<FileUploadContextValue>(
    () => ({
      files,
      addFiles,
      removeFile,
      clearFiles,
      openPicker,
      isDisabled: disabled,
      isDragging,
      setDragging,
      multiple,
      getUpload,
      retryFile: startUpload,
      rejections: uploads.rejected,
      dismissRejection,
      summary,
      rules,
      canAddMore,
    }),
    [
      files,
      addFiles,
      removeFile,
      clearFiles,
      openPicker,
      disabled,
      isDragging,
      multiple,
      getUpload,
      startUpload,
      uploads.rejected,
      dismissRejection,
      summary,
      rules,
      canAddMore,
    ]
  )

  return (
    <FileUploadContext.Provider value={context}>
      <div
        ref={(element) => {
          rootRef.current = element
          if (typeof ref === "function") return ref(element)
          if (ref) ref.current = element
        }}
        data-slot="file-upload"
        data-disabled={disabled ? "" : undefined}
        data-dragging={isDragging ? "" : undefined}
        className={cn("cn-file-upload flex flex-col", className)}
        {...props}
      >
        <input
          ref={inputRef}
          id={inputId}
          type="file"
          name={name}
          accept={accept}
          multiple={multiple}
          disabled={disabled}
          tabIndex={-1}
          aria-hidden="true"
          data-slot="file-upload-input"
          className="sr-only"
          onChange={(event) => {
            addFiles(Array.from(event.currentTarget.files ?? []))
            event.currentTarget.value = ""
          }}
        />
        {children ?? <FileUploadArea />}
        <span
          role="status"
          aria-live="polite"
          data-slot="file-upload-status"
          className="sr-only"
        >
          {announcement}
        </span>
      </div>
    </FileUploadContext.Provider>
  )
}

function hasFiles(event: React.DragEvent) {
  return event.dataTransfer.types.includes("Files")
}

type DropTargetHandlers = Pick<
  React.ComponentProps<"div">,
  "onDragEnter" | "onDragOver" | "onDragLeave" | "onDrop"
>

/**
 * Makes an element take dropped files: it lights while files are over it and
 * hands a drop to the same checks as a pick. Your own handlers run first.
 */
function useFileDropTarget({
  onDragEnter,
  onDragOver,
  onDragLeave,
  onDrop,
}: DropTargetHandlers): DropTargetHandlers {
  const { addFiles, isDisabled, setDragging } = useFileUpload()

  return {
    onDragEnter: (event) => {
      onDragEnter?.(event)
      if (isDisabled || !hasFiles(event)) return
      event.preventDefault()
      setDragging(true)
    },
    onDragOver: (event) => {
      onDragOver?.(event)
      if (!hasFiles(event)) return
      event.preventDefault()
      event.dataTransfer.dropEffect = isDisabled ? "none" : "copy"
    },
    onDragLeave: (event) => {
      onDragLeave?.(event)
      // Leaving for a child isn't leaving the target.
      const next = event.relatedTarget
      if (next instanceof Node && event.currentTarget.contains(next)) return
      setDragging(false)
    },
    onDrop: (event) => {
      onDrop?.(event)
      if (!hasFiles(event)) return
      event.preventDefault()
      setDragging(false)
      addFiles(Array.from(event.dataTransfer.files))
    },
  }
}

function FileUploadDropzone({
  className,
  onClick,
  onKeyDown,
  onDragEnter,
  onDragOver,
  onDragLeave,
  onDrop,
  ...props
}: React.ComponentProps<"div">) {
  const { openPicker, isDisabled, isDragging, multiple } = useFileUpload()
  const dropHandlers = useFileDropTarget({
    onDragEnter,
    onDragOver,
    onDragLeave,
    onDrop,
  })

  return (
    <div
      role="button"
      tabIndex={isDisabled ? -1 : 0}
      aria-disabled={isDisabled || undefined}
      data-slot="file-upload-dropzone"
      data-disabled={isDisabled ? "" : undefined}
      data-dragging={isDragging ? "" : undefined}
      data-multiple={multiple ? "" : undefined}
      className={cn(
        "cn-file-upload-dropzone group/file-upload-dropzone relative flex flex-col items-center justify-center text-center outline-none select-none",
        className
      )}
      onClick={(event) => {
        onClick?.(event)
        if (!event.defaultPrevented) openPicker()
      }}
      onKeyDown={(event) => {
        onKeyDown?.(event)
        if (event.defaultPrevented || event.target !== event.currentTarget) {
          return
        }
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault()
          openPicker()
        }
      }}
      {...dropHandlers}
      {...props}
    />
  )
}

function FileIconGlyph() {
  return (
    <IconPlaceholder
      lucide="FileIcon"
      tabler="IconFile"
      hugeicons="File01Icon"
      phosphor="FileIcon"
      remixicon="RiFileLine"
    />
  )
}

function AlertGlyph() {
  return (
    <IconPlaceholder
      lucide="CircleAlertIcon"
      tabler="IconAlertCircle"
      hugeicons="AlertCircleIcon"
      phosphor="WarningCircleIcon"
      remixicon="RiErrorWarningLine"
    />
  )
}

function CloseGlyph() {
  return (
    <IconPlaceholder
      lucide="XIcon"
      tabler="IconX"
      hugeicons="Cancel01Icon"
      phosphor="XIcon"
      remixicon="RiCloseLine"
    />
  )
}

const RING_LENGTH = 2 * Math.PI * 6

/** A 16px ring that fills with an upload's progress. */
function ProgressRing({ progress }: { progress: number | null }) {
  return (
    <svg
      viewBox="0 0 16 16"
      aria-hidden="true"
      data-slot="file-upload-chip-progress"
      data-indeterminate={progress === null ? "" : undefined}
      className="cn-file-upload-chip-progress shrink-0 -rotate-90"
    >
      <circle cx="8" cy="8" r="6" fill="none" strokeWidth="2" opacity="0.2" />
      <circle
        cx="8"
        cy="8"
        r="6"
        fill="none"
        strokeWidth="2"
        strokeLinecap="round"
        strokeDasharray={`${(RING_LENGTH * (progress ?? 25)) / 100} ${RING_LENGTH}`}
      />
    </svg>
  )
}

/**
 * One file in a field: its picture or icon, name and remove. While it
 * uploads a ring fills in place of the icon; a failed or turned-away file
 * turns destructive and says why in its tooltip.
 */
function FileUploadChip({
  file,
  rejection,
}: {
  file: File
  rejection?: FileUploadRejection
}) {
  const { removeFile, dismissRejection, isDisabled, getUpload, rules } =
    useFileUpload()
  const upload = getUpload(file)
  const status = rejection ? "rejected" : upload.status
  const isImage = file.type.startsWith("image/")
  const url = useFileUrl(isImage && !rejection ? file : null)
  const problem = rejection
    ? describeFileError(rejection.reason, rules)
    : upload.status === "error"
      ? upload.message
      : undefined

  return (
    <span
      title={`${file.name}, ${problem ?? formatFileSize(file.size)}`}
      data-slot="file-upload-chip"
      data-status={status}
      className="cn-file-upload-chip group/file-upload-chip inline-flex shrink-0 items-center"
    >
      {status === "uploading" ? (
        <ProgressRing progress={upload.progress} />
      ) : problem ? (
        <span
          aria-hidden="true"
          data-slot="file-upload-chip-icon"
          className="cn-file-upload-chip-icon flex shrink-0 items-center"
        >
          <AlertGlyph />
        </span>
      ) : url ? (
        <img
          src={url}
          alt=""
          decoding="async"
          data-slot="file-upload-chip-preview"
          className="cn-file-upload-chip-preview shrink-0"
        />
      ) : (
        <span
          aria-hidden="true"
          data-slot="file-upload-chip-icon"
          className="cn-file-upload-chip-icon flex shrink-0 items-center"
        >
          <FileIconGlyph />
        </span>
      )}
      <span className="cn-file-upload-chip-name truncate">{file.name}</span>
      {problem && <span className="sr-only">, {problem}</span>}
      <button
        type="button"
        aria-label={`${rejection ? "Dismiss" : status === "uploading" ? "Cancel" : "Remove"} ${file.name}`}
        disabled={isDisabled}
        data-slot="file-upload-chip-remove"
        className="cn-file-upload-chip-remove flex shrink-0 items-center justify-center outline-none"
        onClick={() =>
          rejection
            ? dismissRejection(rejection.id, { moveFocus: true })
            : removeFile(file, { moveFocus: true })
        }
      >
        <CloseGlyph />
      </button>
    </span>
  )
}

/**
 * A file picker the size and frame of an Input, which it keeps whatever it
 * holds. Empty, it reads like one, with a placeholder that opens the picker.
 * Picked files sit in it as chips on one row that scrolls sideways, with a
 * plus button to add more (or replace the one) at its end.
 * Files dropped on it go through the same checks, and while they're over it
 * the frame lifts and says what a drop does.
 */
function FileUploadField({
  className,
  id,
  placeholder,
  "aria-invalid": ariaInvalid,
  "aria-describedby": ariaDescribedBy,
  onDragEnter,
  onDragOver,
  onDragLeave,
  onDrop,
  ...props
}: Omit<React.ComponentProps<"div">, "placeholder"> & {
  /** Shown while no file is picked. */
  placeholder?: string
}) {
  const { files, rejections, openPicker, isDisabled, isDragging, multiple } =
    useFileUpload()
  const dropHandlers = useFileDropTarget({
    onDragEnter,
    onDragOver,
    onDragLeave,
    onDrop,
  })
  const hasPicked = files.length > 0 || rejections.length > 0
  const isInvalid =
    ariaInvalid === true || ariaInvalid === "true" || rejections.length > 0
  const chipsRef = React.useRef<HTMLDivElement>(null)
  const previousCountRef = React.useRef(files.length + rejections.length)

  const chipCount = files.length + rejections.length

  // An added file is the last chip: bring it into view.
  React.useEffect(() => {
    const chips = chipsRef.current
    if (chips && chipCount > previousCountRef.current) {
      chips.scrollTo({
        left: chips.scrollWidth,
        behavior: getScrollBehavior(chips),
      })
    }
    previousCountRef.current = chipCount
  }, [chipCount])
  const emptyText =
    placeholder ??
    (multiple
      ? "Choose files or drop them here"
      : "Choose a file or drop it here")

  return (
    <div
      data-slot="file-upload-field"
      data-invalid={isInvalid ? "" : undefined}
      data-disabled={isDisabled ? "" : undefined}
      data-dragging={isDragging ? "" : undefined}
      data-filled={hasPicked ? "" : undefined}
      className={cn(
        "cn-file-upload-field group/file-upload-field relative flex w-full min-w-0 items-center",
        className
      )}
      {...dropHandlers}
      {...props}
    >
      {hasPicked && (
        <div
          ref={chipsRef}
          data-slot="file-upload-chips"
          className="cn-file-upload-chips flex min-w-0 flex-1 items-center overflow-x-auto"
        >
          {files.map((file) => (
            <FileUploadChip
              key={`${file.name}-${file.size}-${file.lastModified}`}
              file={file}
            />
          ))}
          {rejections.map((rejection) => (
            <FileUploadChip
              key={rejection.id}
              file={rejection.file}
              rejection={rejection}
            />
          ))}
        </div>
      )}
      <button
        type="button"
        id={id}
        disabled={isDisabled}
        aria-label={
          hasPicked ? (multiple ? "Add files" : "Replace file") : undefined
        }
        data-slot="file-upload-field-browse"
        aria-describedby={ariaDescribedBy}
        className="cn-file-upload-field-browse flex min-w-0 items-center outline-none"
        onClick={openPicker}
      >
        <span
          aria-hidden="true"
          className="cn-file-upload-field-icon flex shrink-0 items-center"
        >
          {hasPicked ? (
            <IconPlaceholder
              lucide="PlusIcon"
              tabler="IconPlus"
              hugeicons="PlusSignIcon"
              phosphor="PlusIcon"
              remixicon="RiAddLine"
            />
          ) : (
            <IconPlaceholder
              lucide="PaperclipIcon"
              tabler="IconPaperclip"
              hugeicons="Attachment01Icon"
              phosphor="PaperclipIcon"
              remixicon="RiAttachment2"
            />
          )}
        </span>
        {!hasPicked && (
          <span className="cn-file-upload-field-text truncate">
            {emptyText}
          </span>
        )}
      </button>
      <span
        aria-hidden="true"
        data-slot="file-upload-field-drop"
        className="cn-file-upload-field-drop pointer-events-none absolute flex items-center justify-center"
      >
        <IconPlaceholder
          lucide="ArrowDownIcon"
          tabler="IconArrowDown"
          hugeicons="ArrowDown02Icon"
          phosphor="ArrowDownIcon"
          remixicon="RiArrowDownLine"
        />
        {multiple ? "Drop to add" : "Drop to upload"}
      </span>
    </div>
  )
}

function PlusGlyph(props: { "data-icon"?: string }) {
  return (
    <IconPlaceholder
      lucide="PlusIcon"
      tabler="IconPlus"
      hugeicons="PlusSignIcon"
      phosphor="PlusIcon"
      remixicon="RiAddLine"
      {...props}
    />
  )
}

function UploadGlyph() {
  return (
    <IconPlaceholder
      lucide="UploadIcon"
      tabler="IconUpload"
      hugeicons="Upload04Icon"
      phosphor="UploadSimpleIcon"
      remixicon="RiUploadLine"
    />
  )
}

type AreaRowStatus = FileUploadStatus | "rejected"

/** What one file in the area is doing, and why it failed if it did. */
function useAreaRow(file: File, rejection?: FileUploadRejection) {
  const { getUpload, rules } = useFileUpload()
  const upload = getUpload(file)
  const status: AreaRowStatus = rejection ? "rejected" : upload.status
  const message = rejection
    ? describeFileError(rejection.reason, rules)
    : upload.status === "error"
      ? (upload.message ?? describeFileError("upload", rules))
      : undefined
  const isImage = file.type.startsWith("image/") && !rejection
  const url = useFileUrl(isImage ? file : null)
  return { status, progress: upload.progress, message, url }
}

/** The line under a file's name: its size, its progress, or what went wrong. */
function AreaMeta({
  file,
  status,
  progress,
  message,
}: {
  file: File
  status: AreaRowStatus
  progress: number | null
  message?: string
}) {
  return (
    <span
      data-slot="file-upload-area-meta"
      data-status={status}
      className="cn-file-upload-area-meta flex min-w-0 items-center"
    >
      {status === "uploading" ? (
        <>
          <span
            role="progressbar"
            aria-label={`Uploading ${file.name}`}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={progress ?? undefined}
            data-slot="file-upload-area-progress"
            data-indeterminate={progress === null ? "" : undefined}
            className="cn-file-upload-area-progress relative overflow-hidden"
          >
            <span
              data-slot="file-upload-area-progress-indicator"
              className="cn-file-upload-area-progress-indicator absolute inset-y-0 start-0 w-full origin-left rtl:origin-right"
              style={{ transform: `scaleX(${(progress ?? 0) / 100})` }}
            />
          </span>
          {/* The room "100%" takes, so the bar beside it stays put. */}
          <span className="w-[5ch] shrink-0 text-start whitespace-nowrap tabular-nums">
            {progress === null ? "Starting" : `${progress}%`}
          </span>
        </>
      ) : message ? (
        <span className="truncate">{message}</span>
      ) : status === "success" ? (
        <>
          <span
            aria-hidden="true"
            data-slot="file-upload-area-success"
            className="cn-file-upload-area-success flex shrink-0"
          >
            <IconPlaceholder
              lucide="CheckIcon"
              tabler="IconCheck"
              hugeicons="Tick02Icon"
              phosphor="CheckIcon"
              remixicon="RiCheckLine"
            />
          </span>
          <span className="truncate">
            Uploaded · {formatFileSize(file.size)}
          </span>
        </>
      ) : (
        <span className="truncate">{formatFileSize(file.size)}</span>
      )}
    </span>
  )
}

/** Retry for a failed upload; focus moves to the row's cancel as it restarts. */
function AreaRetry({ file, label }: { file: File; label?: string }) {
  const { retryFile, isDisabled } = useFileUpload()
  return (
    <button
      type="button"
      aria-label={`Retry ${file.name}`}
      disabled={isDisabled}
      data-slot="file-upload-area-retry"
      className={cn(
        buttonVariants({
          variant: label ? "outline" : "ghost",
          size: label ? "xs" : "icon-xs",
        }),
        "cn-file-upload-area-retry"
      )}
      onClick={(event) => {
        const row = event.currentTarget.closest<HTMLElement>(
          "[data-slot=file-upload-area-item], [data-slot=file-upload-area-single]"
        )
        retryFile(file)
        requestAnimationFrame(() =>
          row
            ?.querySelector<HTMLElement>("[data-slot=file-upload-area-remove]")
            ?.focus()
        )
      }}
    >
      <IconPlaceholder
        lucide="RotateCcwIcon"
        tabler="IconRotate"
        hugeicons="RotateLeft01Icon"
        phosphor="ArrowCounterClockwiseIcon"
        remixicon="RiArrowGoBackLine"
        data-icon={label ? "inline-start" : undefined}
      />
      {label}
    </button>
  )
}

/** Remove a file, cancel its upload, or dismiss a turned-away one. */
function AreaRemove({
  file,
  status,
  rejection,
  withText = false,
}: {
  file: File
  status: AreaRowStatus
  rejection?: FileUploadRejection
  /**
   * A labelled outline button, for the single file's actions. Cancel and
   * Remove take the same room.
   */
  withText?: boolean
}) {
  const { removeFile, dismissRejection, isDisabled } = useFileUpload()
  const action = rejection
    ? "Dismiss"
    : status === "uploading"
      ? "Cancel"
      : "Remove"
  return (
    <button
      type="button"
      aria-label={`${action} ${file.name}`}
      disabled={isDisabled}
      data-slot="file-upload-area-remove"
      className={cn(
        buttonVariants({
          variant: withText ? "outline" : "ghost",
          size: withText ? "xs" : "icon-xs",
        }),
        "cn-file-upload-area-remove"
      )}
      onClick={() =>
        rejection
          ? dismissRejection(rejection.id, { moveFocus: true })
          : removeFile(file, { moveFocus: true })
      }
    >
      {!withText ? (
        <CloseGlyph />
      ) : rejection ? (
        action
      ) : (
        <span className="grid *:[grid-area:1/1]">
          {["Cancel", "Remove"].map((label) => (
            <span
              key={label}
              className={label === action ? undefined : "invisible"}
            >
              {label}
            </span>
          ))}
        </span>
      )}
    </button>
  )
}

function AreaThumb({
  url,
  status,
}: {
  url: string | null
  status: AreaRowStatus
}) {
  const failed = status === "error" || status === "rejected"
  return (
    <span
      aria-hidden="true"
      data-slot="file-upload-area-thumb"
      data-status={status}
      className="cn-file-upload-area-thumb flex shrink-0 items-center justify-center overflow-hidden"
    >
      {failed ? (
        <AlertGlyph />
      ) : url ? (
        <img
          src={url}
          alt=""
          decoding="async"
          className="size-full object-cover"
        />
      ) : (
        <FileIconGlyph />
      )}
    </span>
  )
}

function AreaListItem({
  file,
  rejection,
}: {
  file: File
  rejection?: FileUploadRejection
}) {
  const { status, progress, message, url } = useAreaRow(file, rejection)
  return (
    <li
      data-slot="file-upload-area-item"
      data-status={status}
      className="cn-file-upload-area-item flex items-center"
    >
      <AreaThumb url={url} status={status} />
      <span className="cn-file-upload-area-text flex min-w-0 flex-1 flex-col">
        <span
          data-slot="file-upload-area-name"
          className="cn-file-upload-area-name truncate"
        >
          {file.name}
        </span>
        <AreaMeta
          file={file}
          status={status}
          progress={progress}
          message={message}
        />
      </span>
      <span
        data-slot="file-upload-area-actions"
        className="cn-file-upload-area-actions flex shrink-0 items-center"
      >
        {status === "error" && <AreaRetry file={file} />}
        <AreaRemove file={file} status={status} rejection={rejection} />
      </span>
    </li>
  )
}

/** One file, centred, with its preview; an image fills the box. */
function AreaSingle({
  file,
  rejection,
}: {
  file: File
  rejection?: FileUploadRejection
}) {
  const { openPicker, isDisabled } = useFileUpload()
  const { status, progress, message, url } = useAreaRow(file, rejection)

  return (
    <div
      data-slot="file-upload-area-single"
      data-status={status}
      data-preview={url ? "image" : "file"}
      className="cn-file-upload-area-single group/file-upload-area-single absolute inset-0 flex flex-col items-center justify-center text-center"
    >
      {url ? (
        <img
          src={url}
          alt=""
          decoding="async"
          data-slot="file-upload-area-image"
          className="cn-file-upload-area-image absolute inset-0 size-full object-cover"
        />
      ) : (
        <span
          aria-hidden="true"
          data-slot="file-upload-area-preview"
          data-status={status}
          className="cn-file-upload-area-preview flex shrink-0 items-center justify-center"
        >
          {status === "error" || status === "rejected" ? (
            <AlertGlyph />
          ) : (
            <FileIconGlyph />
          )}
        </span>
      )}
      <div
        data-slot="file-upload-area-bar"
        className="cn-file-upload-area-bar relative flex min-w-0 items-center"
      >
        <span className="cn-file-upload-area-text flex min-w-0 flex-col">
          <span
            data-slot="file-upload-area-name"
            className="cn-file-upload-area-name truncate"
          >
            {file.name}
          </span>
          <AreaMeta
            file={file}
            status={status}
            progress={progress}
            message={message}
          />
        </span>
        <span
          data-slot="file-upload-area-actions"
          className="cn-file-upload-area-actions flex shrink-0 items-center"
        >
          {/* Replace is there while the file uploads too, so the button under
              the pointer stays put when the upload finishes. */}
          {status === "error" ? (
            <AreaRetry file={file} label="Retry" />
          ) : (
            <button
              type="button"
              disabled={isDisabled}
              data-slot="file-upload-area-replace"
              className={cn(
                buttonVariants({ variant: "outline", size: "xs" }),
                "cn-file-upload-area-replace"
              )}
              onClick={openPicker}
            >
              {rejection ? "Choose another" : "Replace"}
            </button>
          )}
          <AreaRemove
            file={file}
            status={status}
            rejection={rejection}
            withText
          />
        </span>
      </div>
    </div>
  )
}

/**
 * The whole upload in one box of a fixed height. Empty, it's a drop zone
 * and a button that opens the picker, with a hint written from `accept`,
 * `maxSize` and `maxFiles`. With one file (no `multiple`) it shows that
 * file, an image filling the box; with several, a header and a list that
 * scrolls inside it. Progress, success, turned-away files and failed
 * uploads with Retry all show in place, so nothing below it moves.
 */
function FileUploadArea({
  className,
  title,
  description,
  icon,
  "aria-invalid": ariaInvalid,
  onDragEnter,
  onDragOver,
  onDragLeave,
  onDrop,
  ...props
}: Omit<React.ComponentProps<"div">, "title"> & {
  /** The empty box's title. */
  title?: React.ReactNode
  /** The empty box's hint. Written from the checks by default. */
  description?: React.ReactNode
  /** The empty box's icon. An upload icon by default. */
  icon?: React.ReactNode
}) {
  const {
    files,
    rejections,
    multiple,
    isDisabled,
    isDragging,
    openPicker,
    summary,
    rules,
    canAddMore,
  } = useFileUpload()
  const dropHandlers = useFileDropTarget({
    onDragEnter,
    onDragOver,
    onDragLeave,
    onDrop,
  })
  const titleId = React.useId()
  const descriptionId = React.useId()
  const view =
    files.length === 0 && rejections.length === 0
      ? "empty"
      : multiple
        ? "list"
        : "single"
  const listRef = React.useRef<HTMLUListElement>(null)
  const previousCountRef = React.useRef(files.length)

  // Turned-away files lead the list, so a pick that has any shows the top;
  // otherwise the newest files are at the end.
  React.useEffect(() => {
    const list = listRef.current
    const added = files.length > previousCountRef.current
    previousCountRef.current = files.length
    if (!list) return
    const behavior = getScrollBehavior(list)
    if (rejections.length > 0) list.scrollTo({ top: 0, behavior })
    else if (added) list.scrollTo({ top: list.scrollHeight, behavior })
  }, [files.length, rejections])

  const singleRejection = rejections[0]
  const singleFile = singleRejection?.file ?? files[0]
  // A list marks its failed rows; a single file's failure is the whole box.
  const isInvalid =
    ariaInvalid === true ||
    ariaInvalid === "true" ||
    (view === "single" && (singleRejection !== undefined || summary.failed > 0))

  return (
    <div
      data-slot="file-upload-area"
      data-view={view}
      data-dragging={isDragging ? "" : undefined}
      data-disabled={isDisabled ? "" : undefined}
      data-invalid={isInvalid ? "" : undefined}
      className={cn(
        "cn-file-upload-area group/file-upload-area relative flex flex-col overflow-hidden",
        className
      )}
      {...dropHandlers}
      {...props}
    >
      {view === "empty" && (
        <button
          type="button"
          disabled={isDisabled}
          aria-labelledby={isDisabled ? undefined : titleId}
          aria-describedby={isDisabled ? undefined : descriptionId}
          data-slot="file-upload-area-browse"
          className="cn-file-upload-area-browse absolute inset-0 flex flex-col items-center justify-center text-center outline-none"
          onClick={openPicker}
        >
          <span
            aria-hidden="true"
            data-slot="file-upload-media"
            className="cn-file-upload-media flex shrink-0 items-center justify-center [&_svg]:pointer-events-none"
          >
            {icon ?? <UploadGlyph />}
          </span>
          <span
            id={titleId}
            data-slot="file-upload-title"
            className="cn-file-upload-title"
          >
            {title ??
              (multiple
                ? "Choose files or drop them here"
                : "Choose a file or drop it here")}
          </span>
          <span
            id={descriptionId}
            data-slot="file-upload-description"
            className="cn-file-upload-description"
          >
            {description ??
              describeFileRules(rules)
                .split(" · ")
                .map((part, index) => (
                  // Each rule stays whole, so a wrap falls between rules.
                  <React.Fragment key={part}>
                    {index > 0 && " "}
                    <span className="whitespace-nowrap">
                      {index > 0 && "· "}
                      {part}
                    </span>
                  </React.Fragment>
                ))}
          </span>
        </button>
      )}
      {view === "single" && singleFile && (
        <AreaSingle
          key={singleRejection?.id ?? "file"}
          file={singleFile}
          rejection={singleRejection}
        />
      )}
      {view === "list" && (
        <>
          <div
            data-slot="file-upload-area-header"
            className="cn-file-upload-area-header flex shrink-0 items-center justify-between"
          >
            <span
              data-slot="file-upload-area-summary"
              className="cn-file-upload-area-summary min-w-0 truncate"
            >
              {describeUploadSummary(summary)}
            </span>
            {canAddMore && (
              <button
                type="button"
                disabled={isDisabled}
                data-slot="file-upload-area-add"
                className={cn(
                  buttonVariants({ variant: "ghost", size: "xs" }),
                  "cn-file-upload-area-add"
                )}
                onClick={openPicker}
              >
                <PlusGlyph data-icon="inline-start" />
                Add files
              </button>
            )}
          </div>
          <ul
            ref={listRef}
            aria-label="Files"
            data-slot="file-upload-area-list"
            className="cn-file-upload-area-list flex min-h-0 flex-1 flex-col overflow-y-auto"
          >
            {rejections.map((rejection) => (
              <AreaListItem
                key={rejection.id}
                file={rejection.file}
                rejection={rejection}
              />
            ))}
            {files.map((file) => (
              <AreaListItem
                key={`${file.name}-${file.size}-${file.lastModified}`}
                file={file}
              />
            ))}
          </ul>
        </>
      )}
      <span
        aria-hidden="true"
        data-slot="file-upload-area-drop"
        className="cn-file-upload-area-drop pointer-events-none absolute inset-0 flex flex-col items-center justify-center"
      >
        <IconPlaceholder
          lucide="ArrowDownIcon"
          tabler="IconArrowDown"
          hugeicons="ArrowDown02Icon"
          phosphor="ArrowDownIcon"
          remixicon="RiArrowDownLine"
        />
        {multiple ? "Drop to add" : "Drop to upload"}
      </span>
    </div>
  )
}

function FileUploadMedia({
  className,
  children,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <div
      aria-hidden="true"
      data-slot="file-upload-media"
      className={cn(
        "cn-file-upload-media flex shrink-0 items-center justify-center [&_svg]:pointer-events-none",
        className
      )}
      {...props}
    >
      {children ?? (
        <IconPlaceholder
          lucide="UploadIcon"
          tabler="IconUpload"
          hugeicons="Upload04Icon"
          phosphor="UploadSimpleIcon"
          remixicon="RiUploadLine"
        />
      )}
    </div>
  )
}

function FileUploadTitle({ className, ...props }: React.ComponentProps<"p">) {
  return (
    <p
      data-slot="file-upload-title"
      className={cn("cn-file-upload-title", className)}
      {...props}
    />
  )
}

function FileUploadDescription({
  className,
  ...props
}: React.ComponentProps<"p">) {
  return (
    <p
      data-slot="file-upload-description"
      className={cn("cn-file-upload-description", className)}
      {...props}
    />
  )
}

function FileUploadTrigger({
  className,
  variant = "outline",
  size = "default",
  type = "button",
  disabled,
  onClick,
  ...props
}: React.ComponentProps<"button"> &
  Pick<React.ComponentProps<typeof Button>, "size" | "variant">) {
  const { openPicker, isDisabled } = useFileUpload()

  return (
    <button
      type={type}
      data-slot="file-upload-trigger"
      data-variant={variant}
      data-size={size}
      disabled={disabled ?? isDisabled}
      className={cn(
        buttonVariants({ variant, size }),
        "cn-file-upload-trigger",
        className
      )}
      onClick={(event) => {
        onClick?.(event)
        if (!event.defaultPrevented) openPicker()
      }}
      {...props}
    />
  )
}

function FileUploadList({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      role="list"
      data-slot="file-upload-list"
      className={cn("cn-file-upload-list flex flex-col", className)}
      {...props}
    />
  )
}

const FileUploadItemContext = React.createContext<File | null>(null)

function useFileUploadItem() {
  const file = React.useContext(FileUploadItemContext)
  if (!file) {
    throw new Error(
      "FileUploadItem parts must be used within <FileUploadItem>."
    )
  }
  return file
}

/** An object URL for the file while it is shown, revoked afterwards. */
function useFileUrl(file: File | null | undefined) {
  const [url, setUrl] = React.useState<string | null>(null)

  React.useEffect(() => {
    if (!file) {
      setUrl(null)
      return
    }
    const nextUrl = URL.createObjectURL(file)
    setUrl(nextUrl)
    return () => URL.revokeObjectURL(nextUrl)
  }, [file])

  return url
}

const ATTACHMENT_STATES = {
  idle: "done",
  uploading: "uploading",
  success: "done",
  error: "error",
} as const satisfies Record<
  FileUploadStatus,
  React.ComponentProps<typeof Attachment>["state"]
>

/** An Attachment for one file; its `state` follows the file's upload unless set. */
function FileUploadItem({
  file,
  className,
  state,
  ...props
}: React.ComponentProps<typeof Attachment> & { file: File }) {
  const { getUpload } = useFileUpload()
  const status = getUpload(file).status

  return (
    <FileUploadItemContext.Provider value={file}>
      <Attachment
        role="listitem"
        data-slot="file-upload-item"
        data-status={status}
        state={state ?? ATTACHMENT_STATES[status]}
        className={cn("cn-file-upload-item", className)}
        {...props}
      />
    </FileUploadItemContext.Provider>
  )
}

/** The file's picture for images, a file icon for anything else. */
function FileUploadItemPreview({
  className,
  children,
  ...props
}: Omit<React.ComponentProps<typeof AttachmentMedia>, "variant">) {
  const file = useFileUploadItem()
  const isImage = file.type.startsWith("image/")
  const url = useFileUrl(isImage ? file : null)

  return (
    <AttachmentMedia
      variant={url ? "image" : "icon"}
      data-slot="file-upload-item-preview"
      className={cn("cn-file-upload-item-preview", className)}
      {...props}
    >
      {url ? (
        <img src={url} alt="" decoding="async" />
      ) : (
        (children ?? (
          <IconPlaceholder
            lucide="FileIcon"
            tabler="IconFile"
            hugeicons="File01Icon"
            phosphor="FileIcon"
            remixicon="RiFileLine"
          />
        ))
      )}
    </AttachmentMedia>
  )
}

/** Removes its row's file, then moves focus to the next row (or the zone). */
function FileUploadItemDelete({
  className,
  variant = "ghost",
  size = "icon-xs",
  onClick,
  children,
  ...props
}: React.ComponentProps<"button"> &
  Pick<React.ComponentProps<typeof Button>, "size" | "variant">) {
  const file = useFileUploadItem()
  const { removeFile, isDisabled } = useFileUpload()

  return (
    <button
      type="button"
      aria-label={`Remove ${file.name}`}
      data-slot="file-upload-item-delete"
      data-variant={variant}
      data-size={size}
      disabled={isDisabled}
      className={cn(
        buttonVariants({ variant, size }),
        "cn-file-upload-item-delete",
        className
      )}
      onClick={(event) => {
        onClick?.(event)
        if (!event.defaultPrevented) removeFile(file, { moveFocus: true })
      }}
      {...props}
    >
      {children ?? (
        <IconPlaceholder
          lucide="XIcon"
          tabler="IconX"
          hugeicons="Cancel01Icon"
          phosphor="XIcon"
          remixicon="RiCloseLine"
        />
      )}
    </button>
  )
}

export {
  FileUpload,
  FileUploadArea,
  FileUploadDropzone,
  FileUploadField,
  FileUploadMedia,
  FileUploadTitle,
  FileUploadDescription,
  FileUploadTrigger,
  FileUploadList,
  FileUploadItem,
  FileUploadItemPreview,
  FileUploadItemDelete,
  useFileUpload,
  useFileUrl,
  checkFiles,
  isFileTypeAccepted,
  formatFileSize,
  describeFileError,
  describeFileRules,
  type FileRejection,
  type FileRejectionReason,
  type FileUploadError,
  type FileUploadErrorReason,
  type FileUploadHandler,
  type FileUploadRejection,
  type FileUploadStatus,
  type FileUploadSummary,
}
