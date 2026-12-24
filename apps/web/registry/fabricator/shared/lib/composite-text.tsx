"use client"

import * as React from "react"
import { cn } from "cn"

import {
  TextEffect,
  useMessages,
  warnOnce,
} from "@/registry/bases/__base__/lib/composite-context"
import { toElement } from "@/registry/bases/__base__/lib/composite-frame"
import { type Tone, tones } from "@/registry/bases/__base__/lib/composite-tone"
import { isImeComposing } from "@/registry/bases/__base__/lib/keyboard-model"
import {
  type TextVariant,
  textVariants,
} from "@/registry/bases/__base__/ui/text"

type TextTag =
  | "span"
  | "p"
  | "div"
  | "h1"
  | "h2"
  | "h3"
  | "h4"
  | "h5"
  | "h6"
  | "label"
  | "legend"
  | "output"
  | "strong"
  | "em"
  | "small"
  | "time"
  | "code"
  | "li"
  | "figcaption"

type EditorProps = {
  /** Control whether the editor is open, for example from a Rename action. */
  editing?: boolean
  defaultEditing?: boolean
  onEditingChange?: (editing: boolean) => void
  multiline?: boolean
  maxLength?: number
  editLabel?: string
  placeholder?: string
  /** Return a message to block the commit and show it. */
  validate?: (value: string) => string | null | undefined
  onValueChange?: (value: string) => void
  /** Return a promise to keep the editor busy until it settles. A rejection keeps the draft. */
  onCommit?: (value: string) => void | Promise<unknown>
  onCancel?: () => void
}

export type TextProps = Omit<React.ComponentProps<"span">, "ref"> &
  EditorProps & {
    ref?: React.Ref<HTMLElement>
    /** A heading variant renders its own tag, any other a span. */
    as?: TextTag
    variant?: TextVariant
    /** Without one, text keeps the colour around it. */
    tone?: Tone
    weight?: "regular" | "medium" | "semibold" | "bold"
    /** Tabular figures, for numbers that change in place. */
    tabular?: boolean
    align?: keyof typeof alignments
    /** Cut overflow to one line with an ellipsis. */
    truncate?: boolean
    /** Clamp to this many lines with an ellipsis. */
    lines?: number
    /** Edit a string in place. */
    editable?: boolean
    dateTime?: string
    htmlFor?: string
  }

const alignments = {
  start: "text-start",
  center: "text-center",
  end: "text-end",
}

/**
 * Cuts words off with an ellipsis, at the end of the only line or the last. In
 * a column that is short of height, a box that clips would lose its lines.
 */
function getClamp(lines: number) {
  // `truncate` alone would lose to the wrapping of a type style.
  if (lines === 1)
    return { className: cn("block min-h-fit truncate text-nowrap") }
  if (lines > 1)
    return {
      className: cn(
        "[display:-webkit-box] min-h-fit overflow-hidden [-webkit-box-orient:vertical]"
      ),
      style: { WebkitLineClamp: lines },
    }
}

function isHeading(
  variant: TextVariant
): variant is Extract<TextVariant, `h${number}`> {
  return variant.startsWith("h")
}

/** Text at a step of the type scale, optionally editable in place. */
export function Text({
  as,
  variant = "base",
  tone,
  weight,
  tabular,
  align,
  truncate,
  lines = 0,
  editable,
  editing,
  defaultEditing,
  onEditingChange,
  multiline,
  maxLength,
  editLabel,
  placeholder,
  validate,
  onValueChange,
  onCommit,
  onCancel,
  className,
  style,
  children,
  ...props
}: TextProps) {
  const motion = React.useContext(TextEffect)
  const isPlain = typeof children === "string"
  const isEditable = editable && isPlain
  const clamp = getClamp(truncate ? 1 : lines)
  let content = children
  if (isEditable)
    content = (
      <EditableText
        clamp={clamp}
        editing={editing}
        defaultEditing={defaultEditing}
        onEditingChange={onEditingChange}
        multiline={multiline}
        maxLength={maxLength}
        editLabel={editLabel}
        placeholder={placeholder}
        validate={validate}
        onValueChange={onValueChange}
        onCommit={onCommit}
        onCancel={onCancel}
      >
        {children}
      </EditableText>
    )
  else if (editable)
    warnOnce(
      "text-editable",
      "Text editable needs a single string child. Rich children stay read-only."
    )
  else if (motion?.effect && isPlain)
    content = (
      <motion.Player
        effect={motion.effect}
        by={motion.by}
        trigger={motion.trigger ?? "mount"}
      >
        {children}
      </motion.Player>
    )
  const Element = toElement(as ?? (isHeading(variant) ? variant : "span"))
  return (
    <Element
      data-slot="composite-text"
      {...props}
      style={clamp?.style && !isEditable ? { ...clamp.style, ...style } : style}
      className={cn(
        textVariants({ variant, tone: null, weight, tabular }),
        tone && tones[tone],
        align && alignments[align],
        // In a row, words give way before a badge or a button does, and what
        // may be cut gives way before words that would wrap.
        truncate || lines === 1 ? "shrink-9999" : "shrink-999",
        // Text to edit is cut inside its button, or this box would clip the
        // focus ring and the editor.
        clamp && (isEditable ? "block min-w-0" : clamp.className),
        className
      )}
    >
      {content}
    </Element>
  )
}

function EditableText({
  children: saved,
  editing,
  defaultEditing = false,
  onEditingChange,
  editLabel,
  placeholder,
  onCancel,
  clamp,
  ...editor
}: EditorProps & {
  children: string
  clamp?: ReturnType<typeof getClamp>
}) {
  const messages = useMessages()
  const [localEditing, setLocalEditing] = React.useState(defaultEditing)
  // Closed from the keyboard, so focus goes back to the text it left.
  const returnsFocus = React.useRef(false)
  const attachTrigger = React.useCallback((node: HTMLButtonElement | null) => {
    if (!node || !returnsFocus.current) return
    returnsFocus.current = false
    const { activeElement, body } = node.ownerDocument
    // The app may have moved it somewhere better, such as a dialog.
    if (!activeElement || activeElement === body)
      node.focus({ preventScroll: true })
  }, [])
  const label = editLabel ?? messages.editText
  function setOpen(next: boolean) {
    if (editing === undefined) setLocalEditing(next)
    onEditingChange?.(next)
  }
  function close(byKeyboard: boolean) {
    returnsFocus.current = byKeyboard
    setOpen(false)
  }
  if (editing ?? localEditing)
    return (
      <TextEditor
        {...editor}
        label={label}
        placeholder={placeholder ?? messages.addText}
        saved={saved}
        onClose={close}
        onCancel={() => {
          close(true)
          onCancel?.()
        }}
      />
    )
  const isEmpty = !saved.trim()
  const text = isEmpty ? placeholder || label : saved
  return (
    <button
      ref={attachTrigger}
      type="button"
      data-slot="composite-text-trigger"
      // eslint-disable-next-line jsx-a11y/role-supports-aria-props -- ARIA 1.3 has it on every role
      aria-description={label}
      className={cn(
        // A press counts as far out as the hover shows.
        "relative max-w-full cursor-text rounded-(--radius-mark) [text-align:inherit] wrap-break-word transition-[background-color,box-shadow] duration-feedback ease-feedback outline-none after:absolute after:-inset-1 hover:bg-hover hover:ring-4 hover:ring-hover focus-visible:ring-1 focus-visible:ring-ring",
        isEmpty && "text-muted-foreground",
        // Words that are cut give the button no baseline, and a gap below.
        clamp && "align-top"
      )}
      onClick={() => setOpen(true)}
    >
      {clamp ? <span {...clamp}>{text}</span> : text}
    </button>
  )
}

function isThenable(value: unknown): value is PromiseLike<unknown> {
  return (
    typeof value === "object" &&
    value !== null &&
    "then" in value &&
    typeof value.then === "function"
  )
}

function selectAll(node: HTMLInputElement | HTMLTextAreaElement | null) {
  node?.focus({ preventScroll: true })
  node?.select()
}

// Mounted while editing, so every session starts from the saved string.
function TextEditor({
  saved,
  label,
  placeholder,
  multiline,
  maxLength,
  validate,
  onValueChange,
  onCommit,
  onClose,
  onCancel,
}: Pick<
  EditorProps,
  "multiline" | "maxLength" | "validate" | "onValueChange" | "onCommit"
> & {
  saved: string
  label: string
  placeholder: string
  onClose: (byKeyboard: boolean) => void
  onCancel: () => void
}) {
  const [draft, setDraft] = React.useState(saved)
  const [error, setError] = React.useState<string>()
  const [isPending, setPending] = React.useState(false)
  const isOpen = React.useRef(false)
  React.useEffect(() => {
    isOpen.current = true
    return () => {
      isOpen.current = false
    }
  }, [])
  const errorId = React.useId()

  function finish(value: string, byKeyboard: boolean) {
    if (isPending) return
    if (value === saved) return onClose(byKeyboard)
    const problem = validate?.(value)
    if (problem) return setError(problem)
    const result = onCommit?.(value)
    if (!isThenable(result)) return onClose(byKeyboard)
    setPending(true)
    // Closed meanwhile, it has nothing to close and nowhere to show an error,
    // which the app then hears of as any other.
    result.then(
      () => {
        if (!isOpen.current) return
        setPending(false)
        onClose(byKeyboard)
      },
      (reason: unknown) => {
        if (!isOpen.current) throw reason
        setPending(false)
        setError(reason instanceof Error ? reason.message : String(reason))
      }
    )
  }

  const field = {
    ref: selectAll,
    "data-slot": "composite-text-editor",
    "aria-label": label,
    "aria-invalid": error ? true : undefined,
    "aria-describedby": error ? errorId : undefined,
    "aria-busy": isPending || undefined,
    readOnly: isPending,
    placeholder,
    maxLength,
    value: draft,
    className: cn(
      // At least 16px on a phone, or iOS zooms the page to the field.
      "[field-sizing:content] max-w-full min-w-[4ch] rounded-(--radius-mark) bg-transparent [text-align:inherit] outline-1 outline-offset-4 outline-ring read-only:opacity-60 max-md:text-[length:max(1rem,1em)]",
      error && "outline-destructive",
      multiline && "w-full resize-none"
    ),
    onChange(event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) {
      const { value } = event.currentTarget
      setDraft(value)
      setError(undefined)
      onValueChange?.(value)
    },
    onBlur(event: React.FocusEvent<HTMLInputElement | HTMLTextAreaElement>) {
      finish(event.currentTarget.value, false)
    },
    onKeyDown(
      event: React.KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>
    ) {
      if (isImeComposing(event.nativeEvent)) return
      if (event.key === "Escape") {
        event.preventDefault()
        event.stopPropagation()
        if (!isPending) onCancel()
      }
      if (event.key === "Enter" && !(multiline && event.shiftKey)) {
        event.preventDefault()
        finish(event.currentTarget.value, true)
      }
    },
  }
  return (
    <>
      {/* The counts size the field where field-sizing isn't supported. */}
      {multiline ? (
        <textarea {...field} rows={draft.split("\n").length} />
      ) : (
        <input {...field} size={Math.max(4, draft.length)} />
      )}
      {error && (
        <span
          id={errorId}
          role="alert"
          data-slot="composite-text-error"
          className={cn(
            textVariants({ variant: "sm", tone: "destructive" }),
            "mt-1 block"
          )}
        >
          {error}
        </span>
      )}
    </>
  )
}
