"use client"

// The record's name, edited where it's read: it saves on leaving the field,
// says while it saves, and keeps what was typed when that fails.
import * as React from "react"
import { cn } from "cn"

import {
  type RecordViewTitleField,
  type RecordViewTitleOptions,
  useOptionalRecordView,
  useRecordViewTitle,
} from "@/registry/bases/__base__/hooks/use-record-view"
import { isImeComposing } from "@/registry/bases/__base__/lib/keyboard-model"
import { useLabels } from "@/registry/bases/__base__/lib/locale"
import { RECORD_VIEW_LABELS } from "@/registry/bases/__base__/lib/record-view-labels"
import { Button } from "@/registry/bases/__base__/ui/button"
import { Spinner } from "@/registry/bases/__base__/ui/spinner"

type RecordViewTitleProps = Omit<
  React.ComponentProps<"textarea">,
  "title" | "value" | "defaultValue" | "children" | "ref"
> & {
  /** Its own title, for one outside a `RecordViewRoot`. */
  title?: string
  onTitleChange?: RecordViewTitleOptions["onTitleChange"]
}

/** Editable, it saves on Enter or on leaving the field; Escape goes back. */
function RecordViewTitle({
  title,
  onTitleChange,
  ...props
}: RecordViewTitleProps) {
  const view = useOptionalRecordView()
  if (title !== undefined || !view)
    return (
      <OwnRecordViewTitle
        {...props}
        title={title ?? ""}
        onTitleChange={onTitleChange}
      />
    )
  // A record that isn't there has no title to show.
  if (view.status === "missing" || view.status === "error") return null
  return (
    <RecordViewTitleText
      placeholder={view.titlePlaceholder}
      maxLength={view.titleMaxLength}
      {...props}
      field={view.titleField}
    />
  )
}

function OwnRecordViewTitle({
  title,
  onTitleChange,
  ...props
}: RecordViewTitleProps & { title: string }) {
  const field = useRecordViewTitle({ title, onTitleChange })
  return <RecordViewTitleText {...props} field={field} />
}

function RecordViewTitleText({
  field,
  className,
  onChange,
  onKeyDown,
  onBlur,
  ...props
}: Omit<RecordViewTitleProps, "title" | "onTitleChange"> & {
  field: RecordViewTitleField
}) {
  const labels = useRecordViewLabels()
  const errorId = React.useId()
  const isLeaving = React.useRef(false)
  const { text, status } = field
  if (!field.isEditable)
    return (
      <p
        aria-hidden="true"
        data-slot="record-view-title"
        className={cn("cn-record-view-title", className)}
      >
        {text}
      </p>
    )
  return (
    <div
      data-slot="record-view-title-field"
      data-status={status}
      className="cn-record-view-title-field relative flex flex-col"
    >
      <textarea
        rows={1}
        aria-label={labels.title}
        aria-invalid={status === "failed" || undefined}
        aria-describedby={status === "failed" ? errorId : undefined}
        {...props}
        data-slot="record-view-title"
        data-escape="undo"
        value={text}
        className={cn(
          "cn-record-view-title field-sizing-content w-full resize-none outline-none",
          className
        )}
        onChange={(event) => {
          onChange?.(event)
          field.setText(event.target.value)
        }}
        onKeyDown={(event) => {
          onKeyDown?.(event)
          if (event.defaultPrevented || isImeComposing(event.nativeEvent))
            return
          if (event.key === "Enter") {
            event.preventDefault()
            event.currentTarget.blur()
          }
          if (event.key === "Escape") {
            event.stopPropagation()
            field.discard()
            isLeaving.current = true
            event.currentTarget.blur()
            isLeaving.current = false
          }
        }}
        onBlur={(event) => {
          onBlur?.(event)
          if (!isLeaving.current) field.save()
        }}
      />
      <span role="status" className="sr-only">
        {status === "saving" && labels.savingTitle}
      </span>
      {status === "saving" && (
        <span
          aria-hidden="true"
          className="cn-record-view-title-saving pointer-events-none absolute"
        >
          <Spinner />
        </span>
      )}
      {status === "failed" && (
        <div
          data-slot="record-view-title-error"
          className="cn-record-view-title-error flex flex-wrap items-center"
        >
          <span id={errorId} role="alert">
            {labels.titleFailed}
          </span>
          <Button size="sm" variant="outline" onClick={field.retry}>
            {labels.retry}
          </Button>
          <Button size="sm" variant="ghost" onClick={field.discard}>
            {labels.discard}
          </Button>
        </div>
      )}
    </div>
  )
}

/** The words of the view around a part, or the root's outside of one. */
function useRecordViewLabels() {
  const provided = useLabels(RECORD_VIEW_LABELS)
  return useOptionalRecordView()?.labels ?? provided
}

export { RecordViewTitle, useRecordViewLabels, type RecordViewTitleProps }
