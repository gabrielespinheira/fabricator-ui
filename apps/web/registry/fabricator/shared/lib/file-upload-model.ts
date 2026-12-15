type FileRejectionReason = "type" | "size" | "count"

type UploadFile = { name: string; type: string; size: number }

type FileRejection<TFile extends UploadFile = UploadFile> = {
  file: TFile
  reason: FileRejectionReason
}

type FileCheckOptions = {
  /** The `accept` attribute: MIME types, `type/*` wildcards and extensions. */
  accept?: string
  /** Largest size in bytes. */
  maxSize?: number
  /** Most files in all, counting `existingCount`. */
  maxFiles?: number
  /** Files already picked. */
  existingCount?: number
}

/**
 * Whether a file matches an `accept` string, as the browser's picker reads
 * it: `.pdf` matches the name's extension, `image/*` the MIME family and
 * `application/pdf` the exact type. A file with no type only matches by
 * extension.
 */
function isFileTypeAccepted(
  file: Pick<UploadFile, "name" | "type">,
  accept: string | undefined
) {
  const patterns = (accept ?? "")
    .split(",")
    .map((pattern) => pattern.trim().toLowerCase())
    .filter(Boolean)
  if (patterns.length === 0) return true

  const name = file.name.toLowerCase()
  const type = file.type.toLowerCase()

  return patterns.some((pattern) => {
    if (pattern === "*" || pattern === "*/*") return true
    if (pattern.startsWith(".")) return name.endsWith(pattern)
    if (!type) return false
    if (pattern.endsWith("/*")) return type.startsWith(pattern.slice(0, -1))
    return type === pattern
  })
}

/**
 * Splits picked or dropped files into the accepted and the rejected, with a
 * reason for each rejection. Type is checked first, then size, then the
 * count, so a file of the wrong type never uses up a place.
 */
function checkFiles<TFile extends UploadFile>(
  files: readonly TFile[],
  {
    accept,
    maxSize = Infinity,
    maxFiles = Infinity,
    existingCount = 0,
  }: FileCheckOptions
) {
  const accepted: TFile[] = []
  const rejected: FileRejection<TFile>[] = []

  for (const file of files) {
    if (!isFileTypeAccepted(file, accept)) {
      rejected.push({ file, reason: "type" })
    } else if (file.size > maxSize) {
      rejected.push({ file, reason: "size" })
    } else if (existingCount + accepted.length >= maxFiles) {
      rejected.push({ file, reason: "count" })
    } else {
      accepted.push(file)
    }
  }

  return { accepted, rejected }
}

const FILE_SIZE_UNITS = ["B", "KB", "MB", "GB", "TB"] as const

/** A byte count for people: `512 B`, `1.5 KB`, `5 MB`, `123 MB`. */
function formatFileSize(bytes: number) {
  let value = bytes
  let unitIndex = 0
  while (value >= 1024 && unitIndex < FILE_SIZE_UNITS.length - 1) {
    value /= 1024
    unitIndex += 1
  }
  const rounded =
    unitIndex === 0 || value >= 100
      ? Math.round(value)
      : Math.round(value * 10) / 10
  return `${rounded} ${FILE_SIZE_UNITS[unitIndex]}`
}

type FileUploadErrorReason = FileRejectionReason | "upload"

/** A file turned away or an upload that failed, for `onError`. */
type FileUploadError<TFile extends UploadFile = UploadFile> = {
  file: TFile
  reason: FileUploadErrorReason
  /** What the component shows for it. */
  message: string
  /** What the upload threw, for `"upload"`. */
  error?: unknown
}

/** `idle` is a picked file with no upload of the component's own. */
type FileUploadStatus = "idle" | "uploading" | "success" | "error"

type FileUploadEntry<TFile> = {
  file: TFile
  status: Exclude<FileUploadStatus, "idle">
  /** 0 to 100, or null until the upload reports any. */
  progress: number | null
  /** Why it failed. */
  message?: string
  /** What the upload resolved with. */
  result?: unknown
}

type FileUploadRejected<TFile> = FileRejection<TFile & UploadFile> & {
  id: string
}

type FileUploadState<TFile> = {
  uploads: FileUploadEntry<TFile>[]
  /** The files the last pick or drop turned away. */
  rejected: FileUploadRejected<TFile>[]
  nextId: number
}

type FileUploadAction<TFile> =
  | { type: "start"; file: TFile }
  | { type: "progress"; file: TFile; progress: number }
  | { type: "success"; file: TFile; result?: unknown }
  | { type: "error"; file: TFile; message: string }
  | { type: "remove"; file: TFile }
  | { type: "sync"; files: readonly TFile[] }
  | { type: "reject"; rejections: readonly FileRejection<TFile & UploadFile>[] }
  | { type: "dismiss"; id?: string }

function createFileUploadState<TFile>(): FileUploadState<TFile> {
  return { uploads: [], rejected: [], nextId: 1 }
}

function updateUpload<TFile>(
  state: FileUploadState<TFile>,
  file: TFile,
  update: (entry: FileUploadEntry<TFile>) => FileUploadEntry<TFile>
): FileUploadState<TFile> {
  let changed = false
  const uploads = state.uploads.map((entry) => {
    if (entry.file !== file) return entry
    changed = true
    return update(entry)
  })
  return changed ? { ...state, uploads } : state
}

/** Upload progress and the turned-away files, as pure state transitions. */
function fileUploadReducer<TFile>(
  state: FileUploadState<TFile>,
  action: FileUploadAction<TFile>
): FileUploadState<TFile> {
  switch (action.type) {
    case "start": {
      const entry: FileUploadEntry<TFile> = {
        file: action.file,
        status: "uploading",
        progress: null,
      }
      const exists = state.uploads.some((item) => item.file === action.file)
      return {
        ...state,
        uploads: exists
          ? state.uploads.map((item) =>
              item.file === action.file ? entry : item
            )
          : [...state.uploads, entry],
      }
    }
    case "progress":
      return updateUpload(state, action.file, (entry) =>
        entry.status === "uploading"
          ? {
              ...entry,
              progress: Math.round(Math.min(100, Math.max(0, action.progress))),
            }
          : entry
      )
    case "success":
      return updateUpload(state, action.file, (entry) => ({
        file: entry.file,
        status: "success",
        progress: 100,
        result: action.result,
      }))
    case "error":
      return updateUpload(state, action.file, (entry) => ({
        ...entry,
        status: "error",
        message: action.message,
      }))
    case "remove":
      return {
        ...state,
        uploads: state.uploads.filter((entry) => entry.file !== action.file),
      }
    case "sync": {
      const uploads = state.uploads.filter((entry) =>
        action.files.includes(entry.file)
      )
      return uploads.length === state.uploads.length
        ? state
        : { ...state, uploads }
    }
    case "reject": {
      if (action.rejections.length === 0 && state.rejected.length === 0) {
        return state
      }
      let nextId = state.nextId
      const rejected = action.rejections.map((rejection) => ({
        ...rejection,
        id: `rejected-${nextId++}`,
      }))
      return { ...state, rejected, nextId }
    }
    case "dismiss":
      return {
        ...state,
        rejected:
          action.id === undefined
            ? []
            : state.rejected.filter((entry) => entry.id !== action.id),
      }
  }
}

/** A file's upload, or `idle` when the component isn't uploading it. */
function getFileUpload<TFile>(
  state: FileUploadState<TFile>,
  file: TFile
): Pick<FileUploadEntry<TFile>, "progress" | "message" | "result"> & {
  status: FileUploadStatus
} {
  const entry = state.uploads.find((item) => item.file === file)
  if (!entry) return { status: "idle", progress: null }
  return entry
}

type FileUploadSummary = {
  count: number
  idle: number
  uploading: number
  succeeded: number
  failed: number
  rejected: number
  /** The running uploads' mean progress, or null with none running. */
  progress: number | null
}

function summarizeUploads<TFile>(
  files: readonly TFile[],
  state: FileUploadState<TFile>
): FileUploadSummary {
  const summary: FileUploadSummary = {
    count: files.length,
    idle: 0,
    uploading: 0,
    succeeded: 0,
    failed: 0,
    rejected: state.rejected.length,
    progress: null,
  }
  let progressTotal = 0
  for (const file of files) {
    const { status, progress } = getFileUpload(state, file)
    if (status === "idle") summary.idle += 1
    else if (status === "success") summary.succeeded += 1
    else if (status === "error") summary.failed += 1
    else {
      summary.uploading += 1
      progressTotal += progress ?? 0
    }
  }
  if (summary.uploading > 0) {
    summary.progress = Math.round(progressTotal / summary.uploading)
  }
  return summary
}

function plural(count: number, one: string, many = `${one}s`) {
  return `${count} ${count === 1 ? one : many}`
}

/** The list's header line: what's running, done or failed. */
function describeUploadSummary(summary: FileUploadSummary) {
  const { count, uploading, succeeded, failed, rejected, progress } = summary
  if (count === 0) {
    return rejected > 0 ? `${plural(rejected, "file")} not added` : ""
  }
  if (uploading > 0) {
    return `Uploading ${uploading} of ${count}${progress === null ? "" : ` · ${progress}%`}`
  }
  if (failed > 0) {
    return succeeded > 0
      ? `${succeeded} uploaded · ${failed} failed`
      : `${plural(failed, "upload")} failed`
  }
  if (succeeded === count) return `${plural(count, "file")} uploaded`
  return plural(count, "file")
}

const ACCEPT_FAMILIES: Record<string, string> = {
  image: "images",
  video: "videos",
  audio: "audio",
  text: "text files",
  font: "fonts",
}

const ACCEPT_NAMES: Record<string, string> = {
  jpeg: "JPG",
  jpg: "JPG",
  webp: "WebP",
  "svg+xml": "SVG",
  svg: "SVG",
  plain: "TXT",
  markdown: "Markdown",
  md: "Markdown",
  msword: "DOC",
  "vnd.openxmlformats-officedocument.wordprocessingml.document": "DOCX",
  "vnd.openxmlformats-officedocument.spreadsheetml.sheet": "XLSX",
  "vnd.ms-excel": "XLS",
  quicktime: "MOV",
}

/** The `accept` list in words, mid-sentence: "images or PDF". */
function listAccept(accept: string | undefined) {
  const names: string[] = []
  for (const raw of (accept ?? "").split(",")) {
    const pattern = raw.trim().toLowerCase()
    if (!pattern || pattern === "*" || pattern === "*/*") continue
    let name: string
    if (pattern.startsWith(".")) {
      const extension = pattern.slice(1)
      name = ACCEPT_NAMES[extension] ?? extension.toUpperCase()
    } else if (pattern.endsWith("/*")) {
      const family = pattern.slice(0, -2)
      name = ACCEPT_FAMILIES[family] ?? `${family} files`
    } else {
      const subtype = pattern.slice(pattern.indexOf("/") + 1)
      name = ACCEPT_NAMES[subtype] ?? subtype.replace(/^x-/, "").toUpperCase()
    }
    if (!names.includes(name)) names.push(name)
  }
  if (names.length === 0) return ""
  return names.length === 1
    ? names[0]!
    : `${names.slice(0, -1).join(", ")} or ${names.at(-1)}`
}

/** An `accept` string for people: `"image/*,.pdf"` is "Images or PDF". */
function describeAccept(accept: string | undefined) {
  const list = listAccept(accept)
  return list.charAt(0).toUpperCase() + list.slice(1)
}

type FileRules = Omit<FileCheckOptions, "existingCount"> & {
  multiple?: boolean
}

/** The idle hint: `Images or PDF · Up to 5 MB each · 3 files at most`. */
function describeFileRules({ accept, maxSize, maxFiles, multiple }: FileRules) {
  const parts: string[] = []
  const types = describeAccept(accept)
  if (types) parts.push(types)
  if (maxSize !== undefined && Number.isFinite(maxSize)) {
    parts.push(`Up to ${formatFileSize(maxSize)}${multiple ? " each" : ""}`)
  }
  if (multiple && maxFiles !== undefined && Number.isFinite(maxFiles)) {
    parts.push(`${plural(maxFiles, "file")} at most`)
  }
  return parts.length > 0 ? parts.join(" · ") : "Any file"
}

/** Why a file was turned away or failed, short enough for one row. */
function describeFileError(
  reason: FileUploadErrorReason,
  { accept, maxSize, maxFiles }: FileRules,
  error?: unknown
) {
  switch (reason) {
    case "type": {
      const types = listAccept(accept)
      return types ? `Only ${types}` : "This type isn't supported"
    }
    case "size":
      return maxSize === undefined
        ? "Too large"
        : `Larger than ${formatFileSize(maxSize)}`
    case "count":
      return maxFiles === undefined || maxFiles <= 1
        ? "Only one file at a time"
        : `Over the ${maxFiles} file limit`
    case "upload":
      return error instanceof Error && error.message
        ? error.message
        : "Upload failed"
  }
}

type FileUploadEvent<TFile extends UploadFile> =
  | { type: "add"; files: readonly TFile[] }
  | { type: "remove"; file: TFile }
  | { type: "success"; file: TFile }
  | { type: "error"; file: TFile; message: string }
  | {
      type: "reject"
      rejections: readonly FileRejection<TFile>[]
      rules: FileRules
    }

/** What a screen reader hears when something happens to the files. */
function describeUploadEvent<TFile extends UploadFile>(
  event: FileUploadEvent<TFile>
) {
  switch (event.type) {
    case "add":
      return event.files.length === 1
        ? `Added ${event.files[0]!.name}`
        : `Added ${plural(event.files.length, "file")}`
    case "remove":
      return `Removed ${event.file.name}`
    case "success":
      return `${event.file.name} uploaded`
    case "error":
      return `${event.file.name} failed to upload: ${event.message}`
    case "reject":
      return event.rejections
        .map(
          ({ file, reason }) =>
            `${file.name} not added: ${describeFileError(reason, event.rules)}`
        )
        .join(". ")
  }
}

type FileUploadHandler<TFile> = (
  file: TFile,
  helpers: {
    /** Aborts when the file is removed, replaced or the component unmounts. */
    signal: AbortSignal
    /** Reports progress, 0 to 100. */
    onProgress: (progress: number) => void
  }
) => Promise<unknown>

/**
 * Runs one upload through the host's handler and turns what it does into
 * actions. Once cancelled it stays silent, whatever the handler does next.
 */
function runFileUpload<TFile extends UploadFile>(
  file: TFile,
  upload: FileUploadHandler<TFile>,
  {
    dispatch,
    onSuccess,
    onError,
  }: {
    dispatch: (action: FileUploadAction<TFile>) => void
    onSuccess: (file: TFile, result: unknown) => void
    onError: (error: FileUploadError<TFile>) => void
  }
) {
  const controller = new AbortController()
  const { signal } = controller
  dispatch({ type: "start", file })
  const promise = (async () => {
    try {
      const result = await upload(file, {
        signal,
        onProgress: (progress) => {
          if (!signal.aborted) dispatch({ type: "progress", file, progress })
        },
      })
      if (signal.aborted) return
      dispatch({ type: "success", file, result })
      onSuccess(file, result)
    } catch (error) {
      if (signal.aborted) return
      const message = describeFileError("upload", {}, error)
      dispatch({ type: "error", file, message })
      onError({ file, reason: "upload", message, error })
    }
  })()
  return { promise, cancel: () => controller.abort() }
}

/**
 * Awaits a host picker (a native document or image picker), reading a
 * cancelled pick, which resolves empty, null or undefined, as no files.
 */
async function normalizePickedFiles<TFile>(
  pick: () => Promise<readonly TFile[] | null | undefined>
): Promise<TFile[]> {
  const picked = await pick()
  return picked ? [...picked] : []
}

export {
  checkFiles,
  isFileTypeAccepted,
  formatFileSize,
  createFileUploadState,
  fileUploadReducer,
  getFileUpload,
  summarizeUploads,
  describeUploadSummary,
  describeAccept,
  describeFileRules,
  describeFileError,
  describeUploadEvent,
  runFileUpload,
  normalizePickedFiles,
  type UploadFile,
  type FileRejection,
  type FileRejectionReason,
  type FileUploadErrorReason,
  type FileUploadError,
  type FileUploadStatus,
  type FileUploadEntry,
  type FileUploadRejected,
  type FileUploadState,
  type FileUploadAction,
  type FileUploadSummary,
  type FileUploadEvent,
  type FileUploadHandler,
  type FileRules,
}
