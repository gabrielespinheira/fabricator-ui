// What an Input type draws. `checkbox`, `radio` and `switch` draw the
// library's controls instead of a text field. On the website they stay native
// inputs; React Native has no form, so radios that share a name find each
// other through a scope here, the way a browser groups them inside a form. On
// React Native the text types pick the keyboard the browser would show.

type InputToggleType = "checkbox" | "radio" | "switch"

function getInputToggleType(type: string | undefined): InputToggleType | null {
  return type === "checkbox" || type === "radio" || type === "switch"
    ? type
    : null
}

type TextInputTraits = {
  inputMode: "text" | "email" | "tel" | "url" | "decimal" | "search"
  /** The text is masked: a password. */
  isSecret: boolean
  /** Addresses and passwords keep the case they are typed in. */
  autoCapitalize?: "none"
}

function getTextInputTraits(type: string | undefined): TextInputTraits {
  switch (type) {
    case "email":
    case "url":
      return { inputMode: type, isSecret: false, autoCapitalize: "none" }
    case "password":
      return { inputMode: "text", isSecret: true, autoCapitalize: "none" }
    case "tel":
    case "search":
      return { inputMode: type, isSecret: false }
    case "number":
      return { inputMode: "decimal", isSecret: false }
    default:
      return { inputMode: "text", isSecret: false }
  }
}

/** A controlled `checked` wins; otherwise the control keeps its own state. */
function getToggleChecked({
  checked,
  own,
}: {
  checked?: boolean
  own: boolean
}) {
  return checked ?? own
}

type RadioNameScope = {
  get: (name: string) => string | undefined
  /** Checks `value` for `name`, unchecking the others. */
  select: (name: string, value: string) => void
  /** Checks `value` unless a radio of `name` is already checked. */
  claim: (name: string, value: string) => void
  /** A radio of `name` mounts; the returned function unmounts it. */
  join: (name: string) => () => void
  subscribe: (listener: () => void) => () => void
}

function createRadioNameScope(): RadioNameScope {
  const values = new Map<string, string>()
  const members = new Map<string, number>()
  const listeners = new Set<() => void>()
  const notify = () => listeners.forEach((listener) => listener())
  const select = (name: string, value: string) => {
    if (values.get(name) === value) return
    values.set(name, value)
    notify()
  }
  return {
    get: (name) => values.get(name),
    select,
    claim: (name, value) => {
      if (!values.has(name)) select(name, value)
    },
    join: (name) => {
      members.set(name, (members.get(name) ?? 0) + 1)
      return () => {
        const count = (members.get(name) ?? 1) - 1
        if (count > 0) {
          members.set(name, count)
          return
        }
        members.delete(name)
        if (values.delete(name)) notify()
      }
    },
    subscribe: (listener) => {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
  }
}

export {
  createRadioNameScope,
  getInputToggleType,
  getTextInputTraits,
  getToggleChecked,
  type InputToggleType,
  type TextInputTraits,
  type RadioNameScope,
}
