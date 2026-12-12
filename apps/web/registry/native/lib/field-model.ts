// What a Field and its control tell each other. The website gets this from the
// DOM: `<label for>` presses the control, and `group-data-*` and `has-*` carry
// state. React Native has neither, so a control joins the nearest Field here.
import * as React from "react"

export function getFieldErrorMessages(
  errors: ({ message?: string } | undefined)[] | undefined
) {
  const messages = (errors ?? []).flatMap((error) =>
    error?.message ? [error.message] : []
  )
  return [...new Set(messages)]
}

type FieldMessage = { kind: "label" | "description" | "error"; text: string }
type FieldScope = {
  messages: readonly FieldMessage[]
  registerMessage: (message: FieldMessage) => () => void
  isInvalid: boolean
  isDisabled: boolean
  /** Whether the control inside is on, for a label that is a choice card. */
  isChecked: boolean
  /** Presses the control: focuses it, or toggles it. */
  activate: () => void
  register: (activate: () => void) => () => void
  setChecked: (isChecked: boolean) => void
}

const FieldContext = React.createContext<FieldScope | null>(null)

/**
 * A scope controls can join. Scopes nest: a label wrapping a Field hears about
 * the control inside it, and a label beside a control presses its Field's.
 */
function useFieldScope({
  isInvalid = false,
  isDisabled = false,
}: {
  isInvalid?: boolean
  isDisabled?: boolean
}) {
  const parent = React.use(FieldContext)
  const [messages, setMessages] = React.useState<FieldMessage[]>([])
  const registerMessage = React.useCallback((message: FieldMessage) => {
    setMessages((current) => [...current, message])
    return () =>
      setMessages((current) => current.filter((item) => item !== message))
  }, [])
  const control = React.useRef<(() => void) | null>(null)
  const [isChecked, setIsChecked] = React.useState(false)
  const parentRegister = parent?.register
  const parentSetChecked = parent?.setChecked
  const parentActivate = parent?.activate

  const register = React.useCallback(
    (activate: () => void) => {
      control.current = activate
      const leaveParent = parentRegister?.(activate)
      return () => {
        control.current = null
        leaveParent?.()
      }
    },
    [parentRegister]
  )
  const setChecked = React.useCallback(
    (next: boolean) => {
      setIsChecked(next)
      parentSetChecked?.(next)
    },
    [parentSetChecked]
  )
  const activate = React.useCallback(() => {
    if (control.current) control.current()
    else parentActivate?.()
  }, [parentActivate])

  const isScopeInvalid = isInvalid || (parent?.isInvalid ?? false)
  const isScopeDisabled = isDisabled || (parent?.isDisabled ?? false)
  return React.useMemo<FieldScope>(
    () => ({
      messages,
      registerMessage,
      isInvalid: isScopeInvalid,
      isDisabled: isScopeDisabled,
      isChecked,
      activate,
      register,
      setChecked,
    }),
    [
      messages,
      registerMessage,
      isScopeInvalid,
      isScopeDisabled,
      isChecked,
      activate,
      register,
      setChecked,
    ]
  )
}

/**
 * Joins the nearest Field, so its label presses this control and it follows the
 * Field's invalid and disabled state. Outside a Field it does nothing.
 */
function useFieldControl({
  activate,
  hint,
  isChecked = false,
}: {
  hint?: string
  activate?: () => void
  isChecked?: boolean
} = {}) {
  const field = React.use(FieldContext)
  const latest = React.useRef(activate)
  React.useEffect(() => {
    latest.current = activate
  })
  const register = field?.register
  React.useEffect(() => register?.(() => latest.current?.()), [register])
  const setChecked = field?.setChecked
  React.useEffect(() => {
    setChecked?.(isChecked)
  }, [setChecked, isChecked])
  return {
    label: field?.messages.find((message) => message.kind === "label")?.text,
    hint: getFieldHint(
      field?.messages.filter((m) => m.kind === "error").map((m) => m.text) ??
        [],
      field?.messages
        .filter((m) => m.kind === "description")
        .map((m) => m.text) ?? [],
      hint
    ),
    isInvalid: field?.isInvalid ?? false,
    isDisabled: field?.isDisabled ?? false,
  }
}

export { FieldContext, useFieldControl, useFieldScope }

export function getFieldHint(
  errors: readonly string[],
  descriptions: readonly string[],
  hint?: string
) {
  return (
    [...new Set([...errors, hint, ...descriptions].filter(Boolean))].join(
      ". "
    ) || undefined
  )
}

export function useFieldMessage(
  kind: FieldMessage["kind"],
  children: React.ReactNode
) {
  const register = React.use(FieldContext)?.registerMessage
  const text = React.Children.toArray(children)
    .filter((child) => typeof child === "string" || typeof child === "number")
    .join(" ")
    .trim()
  React.useEffect(() => {
    if (text) return register?.({ kind, text })
  }, [register, kind, text])
}
