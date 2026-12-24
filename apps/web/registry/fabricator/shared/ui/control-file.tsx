"use client"

// An image and a file: pick one or drop it on the row. With `onUpload` the
// row shows the upload, its failure and a way to try again; without it the
// value is an address that lives as long as the page.
import * as React from "react"
import { cn } from "cn"

import {
  type ControlValueProps,
  useControl,
} from "@/registry/bases/__base__/hooks/use-controls"
import {
  formatControlBytes,
  getFileNameFromUrl,
} from "@/registry/bases/__base__/lib/controls-model"
import {
  ControlField,
  type ControlRowOptions,
  renderInRow,
} from "@/registry/bases/__base__/ui/control"
import { Spinner } from "@/registry/bases/__base__/ui/spinner"
import { IconPlaceholder } from "@/app/(create)/components/icon-placeholder"

type UploadState =
  | { status: "idle" }
  | { status: "uploading"; file: File }
  | { status: "failed"; file: File }

/** One upload at a time: a newer file wins over one still on its way. */
function useControlUpload(
  onUpload: ((file: File) => Promise<string>) | undefined,
  onStored: (url: string, file: File) => void
) {
  const [state, setState] = React.useState<UploadState>({ status: "idle" })
  const latest = React.useRef(0)
  React.useEffect(
    () => () => {
      latest.current = -1
    },
    []
  )
  const upload = async (file: File) => {
    if (!onUpload) {
      onStored(URL.createObjectURL(file), file)
      return
    }
    latest.current += 1
    const turn = latest.current
    setState({ status: "uploading", file })
    try {
      const url = await onUpload(file)
      if (turn !== latest.current) return
      setState({ status: "idle" })
      onStored(url, file)
    } catch {
      if (turn === latest.current) setState({ status: "failed", file })
    }
  }
  return { state, upload, dismiss: () => setState({ status: "idle" }) }
}

/** Whether a file is one `accept` asks for: `image/*`, `.svg`, `text/plain`. */
function isAccepted(file: File, accept: string | undefined) {
  if (!accept) return true
  return accept.split(",").some((part) => {
    const rule = part.trim().toLowerCase()
    if (rule.startsWith(".")) return file.name.toLowerCase().endsWith(rule)
    if (rule.endsWith("/*")) return file.type.startsWith(rule.slice(0, -1))
    return file.type === rule
  })
}

type FilePickerProps = {
  control: ReturnType<typeof useControl<never>>
  accept?: string
  placeholder: string
  name: string | undefined
  detail?: string
  mark: React.ReactNode
  upload: ReturnType<typeof useControlUpload>
  onClear: () => void
}

function FilePicker({
  control,
  accept,
  placeholder,
  name,
  detail,
  mark,
  upload: { state, upload, dismiss },
  onClear,
}: FilePickerProps) {
  const id = React.useId()
  const input = React.useRef<HTMLInputElement>(null)
  const [isOver, setIsOver] = React.useState(false)
  const canEdit = !control.isDisabled && !control.isReadOnly
  const isUploading = state.status === "uploading"
  const hasFailed = state.status === "failed"
  const labelledBy = control.labelProps["aria-labelledby"]
  const text = isUploading
    ? state.file.name
    : hasFailed
      ? "Upload failed"
      : control.isMixed
        ? "Mixed"
        : (name ?? placeholder)
  return (
    <ControlField
      data-slot="control-file"
      variant={control.variant}
      isDisabled={control.isDisabled}
      isInvalid={control.isInvalid || hasFailed}
      data-over={isOver || undefined}
      className="cn-control-file"
      onDragOver={(event) => {
        if (!canEdit) return
        event.preventDefault()
        setIsOver(true)
      }}
      onDragLeave={() => setIsOver(false)}
      onDrop={(event) => {
        if (!canEdit) return
        event.preventDefault()
        setIsOver(false)
        const file = event.dataTransfer.files[0]
        if (file && isAccepted(file, accept)) void upload(file)
      }}
    >
      <input
        ref={input}
        type="file"
        accept={accept}
        tabIndex={-1}
        aria-hidden
        className="sr-only"
        onChange={(event) => {
          const file = event.target.files?.[0]
          // The same file again is a change too.
          event.target.value = ""
          if (file) void upload(file)
        }}
      />
      <button
        id={id}
        type="button"
        data-slot="control-file-trigger"
        disabled={!canEdit || isUploading}
        aria-describedby={control.labelProps["aria-describedby"]}
        aria-labelledby={labelledBy ? `${labelledBy} ${id}` : undefined}
        className="cn-control-file-trigger flex min-w-0 flex-1 items-center self-stretch text-start outline-none"
        onClick={() => input.current?.click()}
      >
        {/* The spinner takes the mark's place in the mark's own room. */}
        <span
          data-slot="control-file-mark"
          className="cn-control-file-mark relative flex shrink-0"
        >
          <span className={cn("contents", isUploading && "invisible")}>
            {mark}
          </span>
          {isUploading ? <Spinner className="absolute inset-0 m-auto" /> : null}
        </span>
        <span
          data-empty={name || isUploading ? undefined : ""}
          data-failed={hasFailed || undefined}
          className="cn-control-trigger-text min-w-0 flex-1 truncate"
        >
          {text}
        </span>
        {detail && !isUploading && !hasFailed ? (
          <span className="cn-control-unit shrink-0">{detail}</span>
        ) : null}
      </button>
      {hasFailed ? (
        <button
          type="button"
          data-slot="control-retry"
          className="cn-control-retry shrink-0 outline-none"
          onClick={() => void upload(state.file)}
        >
          Retry
        </button>
      ) : null}
      {canEdit && (name || hasFailed) && !isUploading ? (
        <button
          type="button"
          data-slot="control-clear"
          aria-label={hasFailed ? "Dismiss" : `Remove ${name}`}
          className="cn-control-clear relative inline-flex shrink-0 items-center justify-center outline-none"
          onClick={hasFailed ? dismiss : onClear}
        >
          <IconPlaceholder
            lucide="XIcon"
            tabler="IconX"
            hugeicons="Cancel01Icon"
            phosphor="XIcon"
            remixicon="RiCloseLine"
          />
        </button>
      ) : null}
      <span role="status" className="sr-only">
        {isUploading ? "Uploading" : hasFailed ? "Upload failed" : null}
      </span>
    </ControlField>
  )
}

type ControlImageProps = ControlValueProps<string | null> &
  ControlRowOptions & {
    /** Stores a picked image and returns its address. */
    onUpload?: (file: File) => Promise<string>
    accept?: string
    placeholder?: string
  }

function ControlImage(props: ControlImageProps) {
  return renderInRow(ImageField, props)
}

function ImageField({
  onUpload,
  accept = "image/*",
  placeholder = "Add image",
  ...props
}: Omit<ControlImageProps, keyof ControlRowOptions>) {
  const control = useControl<string | null>(props)
  const upload = useControlUpload(onUpload, (url) => control.choose(url))
  const src = control.value ?? undefined
  return (
    <FilePicker
      control={control as ReturnType<typeof useControl<never>>}
      accept={accept}
      placeholder={placeholder}
      name={src && getFileNameFromUrl(src)}
      mark={
        src ? (
          // eslint-disable-next-line @next/next/no-img-element -- a picked file has no known size or host
          <img
            src={src}
            alt=""
            loading="lazy"
            decoding="async"
            className="cn-control-image-thumb shrink-0 object-cover"
          />
        ) : (
          <IconPlaceholder
            lucide="ImageIcon"
            tabler="IconPhoto"
            hugeicons="Image01Icon"
            phosphor="ImageIcon"
            remixicon="RiImageLine"
          />
        )
      }
      upload={upload}
      onClear={() => control.choose(null)}
    />
  )
}

type ControlFileValue = { name: string; size: number; url: string }

type ControlFileProps = ControlValueProps<ControlFileValue | null> &
  ControlRowOptions & {
    /** Stores a picked file and returns its address. */
    onUpload?: (file: File) => Promise<string>
    accept?: string
    placeholder?: string
  }

function ControlFile(props: ControlFileProps) {
  return renderInRow(FileField, props)
}

function FileField({
  onUpload,
  accept,
  placeholder = "Add file",
  ...props
}: Omit<ControlFileProps, keyof ControlRowOptions>) {
  const control = useControl<ControlFileValue | null>(props)
  const upload = useControlUpload(onUpload, (url, file) =>
    control.choose({ name: file.name, size: file.size, url })
  )
  return (
    <FilePicker
      control={control as ReturnType<typeof useControl<never>>}
      accept={accept}
      placeholder={placeholder}
      name={control.value?.name}
      detail={
        control.value ? formatControlBytes(control.value.size) : undefined
      }
      mark={
        <IconPlaceholder
          lucide="FileIcon"
          tabler="IconFile"
          hugeicons="FileIcon"
          phosphor="FileIcon"
          remixicon="RiFileLine"
        />
      }
      upload={upload}
      onClear={() => control.choose(null)}
    />
  )
}

export {
  ControlFile,
  ControlImage,
  type ControlFileProps,
  type ControlFileValue,
  type ControlImageProps,
}
