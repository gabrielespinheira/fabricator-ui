"use client"

// The half of Drop that takes files from the device: a zone over the
// browser's own picker. File Upload's checks decide what it takes and its
// drop zone sets the look. The upload, the list and the previews stay in File
// Upload, so a list of cards that only takes a Drag doesn't load them.
import * as React from "react"
import { cn } from "cn"

import {
  announce,
  useMessages,
} from "@/registry/bases/__base__/lib/composite-context"
import {
  FOCUSABLE,
  isElement,
} from "@/registry/bases/__base__/lib/composite-dom"
import type { ElementProps } from "@/registry/bases/__base__/lib/composite-frame"
import {
  checkFiles,
  type FileRejection,
} from "@/registry/bases/__base__/lib/file-upload-model"
import { mergeProps } from "@/registry/bases/__base__/lib/use-render"

export type FileDropProps = ElementProps & {
  /** MIME types and extensions, such as `image/*,.pdf`. */
  accept?: string
  /** Keeps a list. Without it, a new file replaces the last one. */
  multiple?: boolean
  /** The largest file, in bytes. */
  maxSize?: number
  /** The longest list, with `multiple`. */
  maxFiles?: number
  /** The files it holds. Pass it to remove one, or to clear them. */
  value?: readonly File[]
  /** Every file it holds after a pick or a drop. */
  onFiles: (files: File[]) => void
  /** The files it turned away, and why. */
  onFileReject?: (rejections: FileRejection<File>[]) => void
  disabled?: boolean
  /** Names the picker for assistive technology. Defaults to the zone's text. */
  label?: string
  className?: string
  children:
    | React.ReactNode
    | ((state: { active: boolean; files: readonly File[] }) => React.ReactNode)
}

const none: readonly File[] = []

function hasFiles(event: React.DragEvent) {
  return event.dataTransfer.types.includes("Files")
}

export function FileTarget({
  accept,
  multiple = false,
  maxSize,
  maxFiles,
  value,
  onFiles,
  onFileReject,
  disabled = false,
  label,
  className,
  children,
  ref,
  ...props
}: FileDropProps) {
  const messages = useMessages()
  const id = React.useId()
  const input = React.useRef<HTMLInputElement>(null)
  const isOpening = React.useRef(false)
  const leaving = React.useRef<ReturnType<typeof setTimeout>>(undefined)
  const [own, setOwn] = React.useState(none)
  const [isOver, setOver] = React.useState(false)
  const files = value ?? own
  const isActive = isOver && !disabled

  function add(incoming: File[]) {
    const { accepted, rejected } = checkFiles(incoming, {
      accept,
      maxSize,
      maxFiles: multiple ? maxFiles : 1,
      existingCount: multiple ? files.length : 0,
    })
    if (accepted.length > 0) {
      const next = multiple ? [...files, ...accepted] : accepted
      setOwn(next)
      onFiles(next)
      announce(messages.filesAdded(accepted.map(({ name }) => name)))
    }
    if (rejected.length > 0) onFileReject?.(rejected)
    for (const reason of new Set(rejected.map((entry) => entry.reason)))
      announce(
        messages.filesRejected(
          rejected
            .filter((entry) => entry.reason === reason)
            .map(({ file }) => file.name),
          reason
        )
      )
  }

  return (
    <div
      ref={ref as React.Ref<HTMLDivElement>}
      data-slot="composite-drop"
      data-drop-state={isActive ? "active" : undefined}
      data-dragging={isActive ? "" : undefined}
      data-disabled={disabled ? "" : undefined}
      className={cn(
        "cn-file-upload-dropzone relative flex flex-col items-center justify-center text-center select-none has-[>input:focus-visible]:ring-1 has-[>input:focus-visible]:ring-ring forced-colors:has-[>input:focus-visible]:outline-2 forced-colors:has-[>input:focus-visible]:outline-[Highlight] forced-colors:has-[>input:focus-visible]:outline-solid",
        className
      )}
      {...mergeProps<"div">(
        {
          onClick(event) {
            const { target, currentTarget: zone } = event
            if (event.defaultPrevented || !isElement(target)) return
            // A control in the zone, such as one that removes a file, keeps
            // its press. So does a layer opened from inside it.
            const control = target.closest(FOCUSABLE + ", label")
            const isTaken = control !== zone && zone.contains(control)
            if (!zone.contains(target) || isTaken) return
            isOpening.current = true
            input.current?.focus({ preventScroll: true })
            input.current?.click()
            isOpening.current = false
          },
        },
        props
      )}
      onDragEnter={(event) => {
        if (!hasFiles(event)) return
        event.preventDefault()
        clearTimeout(leaving.current)
        setOver(true)
      }}
      onDragOver={(event) => {
        if (!hasFiles(event)) return
        // Without this the browser opens the file in place of the page.
        event.preventDefault()
        clearTimeout(leaving.current)
        event.dataTransfer.dropEffect = disabled ? "none" : "copy"
      }}
      onDragLeave={(event) => {
        const next = event.relatedTarget
        if (isElement(next)) {
          if (!event.currentTarget.contains(next)) setOver(false)
          return
        }
        // They left the window, Escape cancelled the drag, or Safari isn't
        // saying that they only crossed a child: then another event follows.
        leaving.current = setTimeout(() => setOver(false), 150)
      }}
      onDrop={(event) => {
        if (!hasFiles(event)) return
        event.preventDefault()
        setOver(false)
        if (!disabled) add(Array.from(event.dataTransfer.files))
      }}
    >
      {/* The browser's own control, so the zone can hold others beside it. */}
      <input
        ref={input}
        type="file"
        className="sr-only"
        aria-label={label}
        aria-labelledby={label === undefined ? id : undefined}
        accept={accept}
        multiple={multiple}
        disabled={disabled}
        onClick={(event) => {
          // The zone has just heard of this press. One from the keyboard is new.
          if (isOpening.current) event.stopPropagation()
        }}
        onChange={(event) => {
          add(Array.from(event.currentTarget.files ?? []))
          // So that picking the same file again counts.
          event.currentTarget.value = ""
        }}
      />
      <div id={id} className="contents">
        {typeof children === "function"
          ? children({ active: isActive, files })
          : children}
      </div>
    </div>
  )
}
