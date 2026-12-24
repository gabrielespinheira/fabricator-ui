import * as React from "react"
import {
  CheckIcon,
  CircleAlertIcon,
  FileIcon,
  PaperclipIcon,
  PlusIcon,
  RotateCcwIcon,
  UploadIcon,
  XIcon,
} from "@fabricator-ui/icons-react-native"
import { useControllableState } from "@rn-primitives/hooks"
import { cn } from "cn"
import {
  AccessibilityInfo,
  Image,
  Pressable,
  ScrollView,
  View,
} from "react-native"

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
  normalizePickedFiles,
  runFileUpload,
  summarizeUploads,
  type UploadFile,
} from "@/registry/fabricator/shared/lib/file-upload-model"
import { SwapLabel } from "@/registry/native/lib/loading-label"
import { Attachment, AttachmentMedia } from "@/registry/native/ui/attachment"
import { Button } from "@/registry/native/ui/button"
import { Text, TextStyle } from "@/registry/native/ui/text"

type FileUploadFile = UploadFile & { uri: string; lastModified?: number }
const emptyFiles: FileUploadFile[] = []
const ignoreDrag = () => {}

type FileRejection = SharedFileRejection<FileUploadFile>
type FileUploadError = SharedFileUploadError<FileUploadFile>
type FileUploadRejection = FileUploadRejected<FileUploadFile>
type FileUploadProgress = ReturnType<typeof getFileUpload<FileUploadFile>>
type FileUploadProps = Omit<
  React.ComponentProps<typeof View>,
  "defaultValue" | "onChange" | "onError"
> & {
  value?: FileUploadFile[]
  defaultValue?: FileUploadFile[]
  onValueChange?: (files: FileUploadFile[]) => void
  onFileReject?: (rejections: FileRejection[]) => void
  accept?: string
  multiple?: boolean
  maxSize?: number
  maxFiles?: number
  disabled?: boolean
  name?: string
  inputId?: string
  /** The host supplies its document/image picker; assets use URI, name, type and size. */
  onPick?: () => Promise<FileUploadFile[] | null | undefined>
  /** Uploads one accepted file: report 0 to 100 through `onProgress`, throw to fail it. */
  onUpload?: FileUploadHandler<FileUploadFile>
  /** Called with each file whose upload resolved, and what it resolved with. */
  onUploadComplete?: (file: FileUploadFile, result: unknown) => void
  /** Called for each file turned away (`type`, `size`, `count`) or failed (`upload`). */
  onError?: (error: FileUploadError) => void
}
type FileUploadPicker = (options: {
  accept?: string
  multiple: boolean
}) => Promise<FileUploadFile[] | null | undefined>
const FileUploadPickerContext = React.createContext<FileUploadPicker | null>(
  null
)
function FileUploadPickerProvider({
  pickFiles,
  children,
}: {
  pickFiles: FileUploadPicker
  children: React.ReactNode
}) {
  return (
    <FileUploadPickerContext value={pickFiles}>
      {children}
    </FileUploadPickerContext>
  )
}
const FileUploadContext = React.createContext<{
  files: FileUploadFile[]
  addFiles: (files: readonly FileUploadFile[]) => void
  removeFile: (file: FileUploadFile) => void
  clearFiles: () => void
  openPicker: () => Promise<void>
  isDisabled: boolean
  isDragging: boolean
  setDragging: (value: boolean) => void
  multiple: boolean
  canPick: boolean
  getUpload: (file: FileUploadFile) => FileUploadProgress
  retryFile: (file: FileUploadFile) => void
  rejections: FileUploadRejection[]
  dismissRejection: (id?: string) => void
  summary: FileUploadSummary
  rules: FileRules
  canAddMore: boolean
} | null>(null)
const FileUploadItemContext = React.createContext<FileUploadFile | null>(null)
function useFileUpload() {
  const value = React.use(FileUploadContext)
  if (!value) throw new Error("File Upload parts must be inside FileUpload")
  return value
}
function useFileUploadItem() {
  const value = React.use(FileUploadItemContext)
  if (!value)
    throw new Error("File Upload item parts must be inside FileUploadItem")
  return value
}
function useFileUrl(file: FileUploadFile | null | undefined) {
  return file?.uri
}
function useLatest<T>(value: T) {
  const ref = React.useRef(value)
  React.useLayoutEffect(() => {
    ref.current = value
  })
  return ref
}
function FileUpload({
  value: prop,
  defaultValue = emptyFiles,
  onValueChange,
  onFileReject,
  accept,
  multiple = false,
  maxSize,
  maxFiles,
  disabled = false,
  onPick,
  onUpload,
  onUploadComplete,
  onError,
  name: _name,
  inputId,
  className,
  children,
  ...props
}: FileUploadProps) {
  const pickFiles = React.use(FileUploadPickerContext)
  const [current, setFiles] = useControllableState<FileUploadFile[]>({
    prop,
    defaultProp: defaultValue,
    onChange: onValueChange,
  })
  const files = current ?? defaultValue
  const [uploads, dispatch] = React.useReducer(
    fileUploadReducer<FileUploadFile>,
    undefined,
    createFileUploadState<FileUploadFile>
  )
  const cancelsRef = React.useRef(new Map<FileUploadFile, () => void>())
  const latest = useLatest({ onUpload, onUploadComplete, onError })
  const rules = React.useMemo<FileRules>(
    () => ({ accept, maxSize, maxFiles: multiple ? maxFiles : 1, multiple }),
    [accept, maxFiles, maxSize, multiple]
  )
  const announce = React.useCallback((message: string) => {
    if (message) AccessibilityInfo.announceForAccessibility(message)
  }, [])
  const cancelUpload = React.useCallback((file: FileUploadFile) => {
    cancelsRef.current.get(file)?.()
    cancelsRef.current.delete(file)
  }, [])
  const startUpload = React.useCallback(
    (file: FileUploadFile) => {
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
    (incoming: readonly FileUploadFile[]) => {
      if (disabled || !incoming.length) return
      const { accepted, rejected } = checkFiles(incoming, {
        accept,
        maxSize,
        maxFiles: multiple ? maxFiles : 1,
        existingCount: multiple ? files.length : 0,
      })
      if (accepted.length) {
        if (!multiple) files.forEach(cancelUpload)
        setFiles(multiple ? [...files, ...accepted] : accepted)
      }
      dispatch({ type: "reject", rejections: rejected })
      if (rejected.length) {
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
  const openPicker = React.useCallback(async () => {
    if (disabled) return
    const pick =
      onPick ?? (pickFiles && (() => pickFiles({ accept, multiple })))
    if (pick) addFiles(await normalizePickedFiles(pick))
  }, [accept, addFiles, disabled, multiple, onPick, pickFiles])
  const canPick = Boolean(onPick || pickFiles)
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
  const getUpload = React.useCallback(
    (file: FileUploadFile) => getFileUpload(uploads, file),
    [uploads]
  )
  const summary = React.useMemo(
    () => summarizeUploads(files, uploads),
    [files, uploads]
  )
  const canAddMore =
    !multiple || maxFiles === undefined || files.length < maxFiles
  const context = React.useMemo(
    () => ({
      files,
      addFiles,
      removeFile: (file: FileUploadFile) => {
        if (disabled) return
        cancelUpload(file)
        dispatch({ type: "remove", file })
        setFiles(files.filter((entry) => entry !== file))
        announce(describeUploadEvent({ type: "remove", file }))
      },
      clearFiles: () => {
        if (disabled) return
        files.forEach(cancelUpload)
        dispatch({ type: "dismiss" })
        setFiles([])
      },
      openPicker,
      isDisabled: disabled,
      canPick,
      isDragging: false,
      setDragging: ignoreDrag,
      multiple,
      getUpload,
      retryFile: startUpload,
      rejections: uploads.rejected,
      dismissRejection: (id?: string) => dispatch({ type: "dismiss", id }),
      summary,
      rules,
      canAddMore,
    }),
    [
      addFiles,
      announce,
      canAddMore,
      canPick,
      cancelUpload,
      disabled,
      files,
      getUpload,
      multiple,
      openPicker,
      rules,
      setFiles,
      startUpload,
      summary,
      uploads.rejected,
    ]
  )
  return (
    <FileUploadContext value={context}>
      <View
        data-slot="file-upload"
        nativeID={inputId}
        data-disabled={disabled}
        className={cn("cn-file-upload gap-3", className)}
        {...props}
      >
        {children ?? <FileUploadArea />}
      </View>
    </FileUploadContext>
  )
}
function FileUploadDropzone({
  className,
  children,
  ...props
}: React.ComponentProps<typeof View>) {
  const { isDisabled } = useFileUpload()
  return (
    <View
      data-slot="file-upload-dropzone"
      data-disabled={isDisabled}
      className={cn("cn-file-upload-dropzone items-center", className)}
      {...props}
    >
      {children}
    </View>
  )
}
function FileUploadField({
  placeholder,
  className,
  "aria-invalid": ariaInvalid,
  ...props
}: React.ComponentProps<typeof Button> & {
  placeholder?: string
  "aria-invalid"?: boolean
}) {
  const { files, rejections, multiple, openPicker, isDisabled, canPick } =
    useFileUpload()
  const hasPicked = files.length > 0 || rejections.length > 0
  const isInvalid = ariaInvalid === true || rejections.length > 0
  const chipsRef = React.useRef<React.ComponentRef<typeof ScrollView>>(null)
  const chipCount = files.length + rejections.length
  const previousCount = React.useRef(chipCount)
  // An added file is the last chip: bring it into view.
  React.useEffect(() => {
    if (chipCount > previousCount.current) {
      chipsRef.current?.scrollToEnd({ animated: true })
    }
    previousCount.current = chipCount
  }, [chipCount])
  return (
    <View
      data-slot="file-upload-field"
      data-filled={hasPicked}
      data-invalid={isInvalid}
      data-disabled={isDisabled}
      className={cn(
        "cn-file-upload-field corner-curve flex-row items-center",
        className
      )}
    >
      {hasPicked && (
        <ScrollView
          ref={chipsRef}
          horizontal
          showsHorizontalScrollIndicator={false}
          data-slot="file-upload-chips"
          className="cn-file-upload-chips min-w-0 flex-1"
          contentContainerClassName="items-center gap-(--density-4)"
        >
          {files.map((file) => (
            <FileUploadChip key={file.uri} file={file} />
          ))}
          {rejections.map((rejection) => (
            <FileUploadChip
              key={rejection.id}
              file={rejection.file}
              rejection={rejection}
            />
          ))}
        </ScrollView>
      )}
      <Pressable
        role="button"
        data-slot="file-upload-field-browse"
        data-filled={hasPicked}
        disabled={isDisabled || !canPick}
        accessibilityState={{ disabled: isDisabled || !canPick }}
        accessibilityLabel={
          hasPicked ? (multiple ? "Add files" : "Replace file") : undefined
        }
        hitSlop={8}
        onPress={() => void openPicker()}
        className="cn-file-upload-field-browse corner-curve flex-row items-center"
        {...props}
      >
        <TextStyle className="cn-file-upload-field-icon">
          {hasPicked ? <PlusIcon size={14} /> : <PaperclipIcon size={16} />}
        </TextStyle>
        {hasPicked ? null : (
          <Text numberOfLines={1} className="cn-file-upload-field-text">
            {placeholder ?? (multiple ? "Choose files" : "Choose a file")}
          </Text>
        )}
      </Pressable>
    </View>
  )
}
function FileUploadChip({
  file,
  rejection,
}: {
  file: FileUploadFile
  rejection?: FileUploadRejection
}) {
  const { removeFile, dismissRejection, isDisabled, getUpload, rules } =
    useFileUpload()
  const upload = getUpload(file)
  const status = rejection ? "rejected" : upload.status
  const problem = rejection
    ? describeFileError(rejection.reason, rules)
    : upload.status === "error"
      ? upload.message
      : undefined
  const failed = status === "error" || status === "rejected"
  return (
    <View
      data-slot="file-upload-chip"
      data-status={status}
      accessibilityLabel={`${file.name}, ${problem ?? formatFileSize(file.size)}`}
      className="cn-file-upload-chip corner-curve flex-row items-center"
    >
      <View
        data-slot="file-upload-chip-preview"
        className="cn-file-upload-chip-preview items-center justify-center"
      >
        {status === "uploading" ? (
          <Text
            data-slot="file-upload-chip-progress"
            className="cn-file-upload-chip-progress"
          >
            {Math.round(upload.progress ?? 0)}
          </Text>
        ) : (
          <View data-slot="file-upload-chip-icon">
            <TextStyle
              data-status={status}
              className="cn-file-upload-chip-icon"
            >
              {failed ? <CircleAlertIcon size={14} /> : <FileIcon size={14} />}
            </TextStyle>
          </View>
        )}
      </View>
      <Text
        numberOfLines={1}
        data-status={status}
        className="cn-file-upload-chip-name"
      >
        {file.name}
      </Text>
      <Pressable
        role="button"
        data-slot="file-upload-chip-remove"
        disabled={isDisabled}
        hitSlop={10}
        accessibilityLabel={`${rejection ? "Dismiss" : status === "uploading" ? "Cancel" : "Remove"} ${file.name}`}
        onPress={() =>
          rejection ? dismissRejection(rejection.id) : removeFile(file)
        }
        className="cn-file-upload-chip-remove corner-curve items-center justify-center"
      >
        <TextStyle
          data-status={status}
          className="cn-file-upload-chip-remove-icon"
        >
          <XIcon size={14} />
        </TextStyle>
      </Pressable>
    </View>
  )
}
type AreaRowStatus = FileUploadStatus | "rejected"
function useAreaRow(file: FileUploadFile, rejection?: FileUploadRejection) {
  const { getUpload, rules } = useFileUpload()
  const upload = getUpload(file)
  const status: AreaRowStatus = rejection ? "rejected" : upload.status
  const message = rejection
    ? describeFileError(rejection.reason, rules)
    : upload.status === "error"
      ? (upload.message ?? describeFileError("upload", rules))
      : undefined
  const image = file.type.startsWith("image/") && !rejection ? file.uri : null
  return { status, progress: upload.progress, message, image }
}
function AreaMeta({
  file,
  status,
  progress,
  message,
  centered = false,
}: {
  file: FileUploadFile
  status: AreaRowStatus
  progress: number | null
  message?: string
  centered?: boolean
}) {
  const failed = status === "error" || status === "rejected"
  return (
    <View
      data-slot="file-upload-area-meta"
      data-status={status}
      className={cn(
        "cn-file-upload-area-meta min-w-0 flex-row items-center",
        centered && "justify-center"
      )}
    >
      <TextStyle
        className={cn(
          "cn-file-upload-area-meta-text",
          failed && "text-destructive-text"
        )}
      >
        {status === "uploading" ? (
          <>
            <View
              role="progressbar"
              accessibilityLabel={`Uploading ${file.name}`}
              accessibilityValue={{ min: 0, max: 100, now: progress ?? 0 }}
              data-slot="file-upload-area-progress"
              className="cn-file-upload-area-progress overflow-hidden"
            >
              <View
                data-slot="file-upload-area-progress-indicator"
                className="cn-file-upload-area-progress-indicator h-full"
                style={{ width: `${progress ?? 0}%` }}
              />
            </View>
            {/* The room "100%" takes, so the bar beside it stays put; the
                longer word runs past it. */}
            <View className="w-9">
              <Text numberOfLines={1} className="w-16 tabular-nums">
                {progress === null ? "Starting" : `${progress}%`}
              </Text>
            </View>
          </>
        ) : message ? (
          <Text numberOfLines={1}>{message}</Text>
        ) : status === "success" ? (
          <>
            <View
              data-slot="file-upload-area-success"
              className="cn-file-upload-area-success"
            >
              <TextStyle className="cn-file-upload-area-success-text">
                <CheckIcon size={12} />
              </TextStyle>
            </View>
            <Text numberOfLines={1}>
              Uploaded · {formatFileSize(file.size)}
            </Text>
          </>
        ) : (
          <Text numberOfLines={1}>{formatFileSize(file.size)}</Text>
        )}
      </TextStyle>
    </View>
  )
}
function AreaRetry({
  file,
  withText = false,
}: {
  file: FileUploadFile
  withText?: boolean
}) {
  const { retryFile, isDisabled } = useFileUpload()
  return (
    <Button
      data-slot="file-upload-area-retry"
      variant={withText ? "outline" : "ghost"}
      size={withText ? "xs" : "icon-xs"}
      disabled={isDisabled}
      accessibilityLabel={`Retry ${file.name}`}
      className="cn-file-upload-area-retry"
      onPress={() => retryFile(file)}
    >
      <RotateCcwIcon />
      {withText ? <Text>Retry</Text> : null}
    </Button>
  )
}
function AreaRemove({
  file,
  status,
  rejection,
  withText = false,
}: {
  file: FileUploadFile
  status: AreaRowStatus
  rejection?: FileUploadRejection
  withText?: boolean
}) {
  const { removeFile, dismissRejection, isDisabled } = useFileUpload()
  const action = rejection
    ? "Dismiss"
    : status === "uploading"
      ? "Cancel"
      : "Remove"
  return (
    <Button
      data-slot="file-upload-area-remove"
      variant={withText ? "outline" : "ghost"}
      size={withText ? "xs" : "icon-xs"}
      disabled={isDisabled}
      accessibilityLabel={`${action} ${file.name}`}
      className="cn-file-upload-area-remove"
      onPress={() =>
        rejection ? dismissRejection(rejection.id) : removeFile(file)
      }
    >
      {!withText ? (
        <XIcon />
      ) : action === "Dismiss" ? (
        <Text>{action}</Text>
      ) : (
        <SwapLabel labels={["Cancel", "Remove"]} value={action} />
      )}
    </Button>
  )
}
function AreaThumb({
  image,
  status,
}: {
  image: string | null
  status: AreaRowStatus
}) {
  const failed = status === "error" || status === "rejected"
  return (
    <View
      data-slot="file-upload-area-thumb"
      data-status={status}
      className="cn-file-upload-area-thumb corner-curve shrink-0 items-center justify-center overflow-hidden"
    >
      <TextStyle
        className={cn(
          "cn-file-upload-area-thumb-text",
          failed && "text-destructive-text"
        )}
      >
        {failed ? (
          <CircleAlertIcon />
        ) : image ? (
          <Image source={{ uri: image }} alt="" className="size-full" />
        ) : (
          <FileIcon />
        )}
      </TextStyle>
    </View>
  )
}
function AreaListItem({
  file,
  rejection,
}: {
  file: FileUploadFile
  rejection?: FileUploadRejection
}) {
  const { status, progress, message, image } = useAreaRow(file, rejection)
  return (
    <View
      data-slot="file-upload-area-item"
      data-status={status}
      className="cn-file-upload-area-item corner-curve flex-row items-center"
    >
      <AreaThumb image={image} status={status} />
      <View className="cn-file-upload-area-text min-w-0 flex-1">
        <Text
          numberOfLines={1}
          data-slot="file-upload-area-name"
          className="cn-file-upload-area-name"
        >
          {file.name}
        </Text>
        <AreaMeta
          file={file}
          status={status}
          progress={progress}
          message={message}
        />
      </View>
      <View
        data-slot="file-upload-area-actions"
        className="cn-file-upload-area-actions flex-row items-center"
      >
        {status === "error" ? <AreaRetry file={file} /> : null}
        <AreaRemove file={file} status={status} rejection={rejection} />
      </View>
    </View>
  )
}
function AreaSingle({
  file,
  rejection,
}: {
  file: FileUploadFile
  rejection?: FileUploadRejection
}) {
  const { openPicker, isDisabled, canPick } = useFileUpload()
  const { status, progress, message, image } = useAreaRow(file, rejection)
  const failed = status === "error" || status === "rejected"
  return (
    <View
      data-slot="file-upload-area-single"
      data-status={status}
      data-preview={image ? "image" : "file"}
      className="cn-file-upload-area-single absolute inset-0 items-center justify-center"
    >
      {image ? (
        <Image
          source={{ uri: image }}
          alt=""
          data-slot="file-upload-area-image"
          data-status={status}
          className="cn-file-upload-area-image absolute inset-0 size-full"
        />
      ) : (
        <View
          data-slot="file-upload-area-preview"
          data-status={status}
          className="cn-file-upload-area-preview corner-curve items-center justify-center"
        >
          <TextStyle
            className={cn(
              "cn-file-upload-area-preview-text",
              failed && "text-destructive-text"
            )}
          >
            {failed ? <CircleAlertIcon size={20} /> : <FileIcon size={20} />}
          </TextStyle>
        </View>
      )}
      <View
        data-slot="file-upload-area-bar"
        data-preview={image ? "image" : "file"}
        className="cn-file-upload-area-bar corner-curve min-w-0"
      >
        <View
          className={cn(
            "cn-file-upload-area-text min-w-0",
            image ? "flex-1" : "w-full items-center"
          )}
        >
          <Text
            numberOfLines={1}
            data-slot="file-upload-area-name"
            className="cn-file-upload-area-name"
          >
            {file.name}
          </Text>
          <AreaMeta
            file={file}
            status={status}
            progress={progress}
            message={message}
            centered={!image}
          />
        </View>
        <View
          data-slot="file-upload-area-actions"
          className="cn-file-upload-area-actions flex-row items-center justify-center"
        >
          {/* Replace is there while the file uploads too, so the button under
              the finger stays put when the upload finishes. */}
          {status === "error" ? (
            <AreaRetry file={file} withText />
          ) : (
            <Button
              data-slot="file-upload-area-replace"
              variant="outline"
              size="xs"
              disabled={isDisabled || !canPick}
              className="cn-file-upload-area-replace"
              onPress={() => void openPicker()}
            >
              <Text>{rejection ? "Choose another" : "Replace"}</Text>
            </Button>
          )}
          <AreaRemove
            file={file}
            status={status}
            rejection={rejection}
            withText
          />
        </View>
      </View>
    </View>
  )
}
/**
 * The whole upload in one box of a fixed height: the picker's button while
 * empty, one file centred (an image filling the box), or a header and a
 * list that scrolls inside it. Progress, success, turned-away files and
 * failed uploads with Retry all show in place.
 */
function FileUploadArea({
  className,
  title,
  description,
  icon,
  "aria-invalid": ariaInvalid,
  ...props
}: React.ComponentProps<typeof View> & {
  /** The empty box's title. */
  title?: React.ReactNode
  /** The empty box's hint. Written from the checks by default. */
  description?: React.ReactNode
  /** The empty box's icon. An upload icon by default. */
  icon?: React.ReactNode
  "aria-invalid"?: boolean
}) {
  const {
    files,
    rejections,
    multiple,
    isDisabled,
    canPick,
    openPicker,
    summary,
    rules,
    canAddMore,
  } = useFileUpload()
  const view =
    files.length === 0 && rejections.length === 0
      ? "empty"
      : multiple
        ? "list"
        : "single"
  const singleRejection = rejections[0]
  const singleFile = singleRejection?.file ?? files[0]
  const isInvalid =
    ariaInvalid === true ||
    (view === "single" && (singleRejection !== undefined || summary.failed > 0))
  const heading = title ?? (multiple ? "Choose files" : "Choose a file")
  return (
    <View
      data-slot="file-upload-area"
      data-view={view}
      data-disabled={isDisabled}
      data-invalid={isInvalid}
      className={cn(
        "cn-file-upload-area corner-curve relative overflow-hidden",
        className
      )}
      {...props}
    >
      {view === "empty" ? (
        <Pressable
          role="button"
          disabled={isDisabled || !canPick}
          accessibilityState={{ disabled: isDisabled || !canPick }}
          accessibilityHint={
            typeof description === "string"
              ? description
              : describeFileRules(rules)
          }
          data-slot="file-upload-area-browse"
          className="cn-file-upload-area-browse absolute inset-0 items-center justify-center"
          onPress={() => void openPicker()}
        >
          <View
            data-slot="file-upload-media"
            className="cn-file-upload-media corner-curve"
          >
            {icon ?? <UploadIcon size={20} />}
          </View>
          <Text
            data-slot="file-upload-title"
            className="cn-file-upload-title text-center"
          >
            {heading}
          </Text>
          <Text
            data-slot="file-upload-description"
            className="cn-file-upload-description text-center"
          >
            {description ?? describeFileRules(rules)}
          </Text>
        </Pressable>
      ) : null}
      {view === "single" && singleFile ? (
        <AreaSingle
          key={singleRejection?.id ?? "file"}
          file={singleFile}
          rejection={singleRejection}
        />
      ) : null}
      {view === "list" ? (
        <>
          <View
            data-slot="file-upload-area-header"
            className="cn-file-upload-area-header flex-row items-center justify-between"
          >
            <Text
              numberOfLines={1}
              data-slot="file-upload-area-summary"
              className="cn-file-upload-area-summary min-w-0 shrink"
            >
              {describeUploadSummary(summary)}
            </Text>
            {canAddMore ? (
              <Button
                data-slot="file-upload-area-add"
                variant="ghost"
                size="xs"
                disabled={isDisabled || !canPick}
                className="cn-file-upload-area-add"
                onPress={() => void openPicker()}
              >
                <PlusIcon />
                <Text>Add files</Text>
              </Button>
            ) : null}
          </View>
          <ScrollView
            accessibilityLabel="Files"
            data-slot="file-upload-area-list"
            className="cn-file-upload-area-list flex-1"
            contentContainerClassName="gap-(--density-2) px-(--density-6) pb-(--density-6)"
          >
            {rejections.map((rejection) => (
              <AreaListItem
                key={rejection.id}
                file={rejection.file}
                rejection={rejection}
              />
            ))}
            {files.map((file) => (
              <AreaListItem key={file.uri} file={file} />
            ))}
          </ScrollView>
        </>
      ) : null}
    </View>
  )
}
function FileUploadMedia({
  className,
  children,
  ...props
}: React.ComponentProps<typeof View>) {
  return (
    <View
      data-slot="file-upload-media"
      className={cn("cn-file-upload-media", className)}
      {...props}
    >
      {children ?? <UploadIcon size={20} />}
    </View>
  )
}
function FileUploadTitle({
  className,
  ...props
}: React.ComponentProps<typeof Text>) {
  return (
    <Text
      data-slot="file-upload-title"
      className={cn("cn-file-upload-title text-center", className)}
      {...props}
    />
  )
}
function FileUploadDescription({
  className,
  ...props
}: React.ComponentProps<typeof Text>) {
  return (
    <Text
      data-slot="file-upload-description"
      className={cn("cn-file-upload-description text-center", className)}
      {...props}
    />
  )
}
function FileUploadTrigger({
  className,
  onPress,
  disabled,
  ...props
}: React.ComponentProps<typeof Button>) {
  const { openPicker, isDisabled, canPick } = useFileUpload()
  return (
    <Button
      data-slot="file-upload-trigger"
      variant="outline"
      className={cn("cn-file-upload-trigger", className)}
      disabled={disabled ?? (isDisabled || !canPick)}
      onPress={(event) => {
        onPress?.(event)
        if (!event.defaultPrevented) void openPicker()
      }}
      {...props}
    />
  )
}
function FileUploadList({
  className,
  ...props
}: React.ComponentProps<typeof View>) {
  return (
    <View
      data-slot="file-upload-list"
      className={cn("cn-file-upload-list", className)}
      {...props}
    />
  )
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
function FileUploadItem({
  file,
  className,
  state,
  ...props
}: React.ComponentProps<typeof Attachment> & { file: FileUploadFile }) {
  const { getUpload } = useFileUpload()
  const status = getUpload(file).status
  return (
    <FileUploadItemContext value={file}>
      <Attachment
        data-slot="file-upload-item"
        data-status={status}
        state={state ?? ATTACHMENT_STATES[status]}
        className={cn("cn-file-upload-item", className)}
        {...props}
      />
    </FileUploadItemContext>
  )
}
function FileUploadItemPreview({
  className,
  children,
  ...props
}: Omit<React.ComponentProps<typeof AttachmentMedia>, "variant">) {
  const file = useFileUploadItem()
  return (
    <AttachmentMedia
      data-slot="file-upload-item-preview"
      variant={file.type.startsWith("image/") ? "image" : "icon"}
      className={cn("cn-file-upload-item-preview", className)}
      {...props}
    >
      {file.type.startsWith("image/") ? (
        <Image source={{ uri: file.uri }} alt="" className="size-full" />
      ) : (
        (children ?? <FileIcon />)
      )}
    </AttachmentMedia>
  )
}
function FileUploadItemDelete({
  className,
  onPress,
  children,
  ...props
}: React.ComponentProps<typeof Button>) {
  const file = useFileUploadItem()
  const { removeFile, isDisabled } = useFileUpload()
  return (
    <Button
      data-slot="file-upload-item-delete"
      variant="ghost"
      size="icon-xs"
      accessibilityLabel={`Remove ${file.name}`}
      disabled={isDisabled}
      className={cn("cn-file-upload-item-delete", className)}
      onPress={(event) => {
        onPress?.(event)
        if (!event.defaultPrevented) removeFile(file)
      }}
      {...props}
    >
      {children ?? <XIcon />}
    </Button>
  )
}
export {
  FileUploadPickerProvider,
  type FileUploadPicker,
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
  type FileUploadFile,
}
