export type ToastType = "default" | "success" | "error" | "info" | "warning"

export type Action =
  | { type: "open" | "close" | "toggle"; target: string }
  | { type: "toast"; message: string; toastType: ToastType }

export const ACTION_ATTRIBUTES = [
  "wf-open",
  "wf-close",
  "wf-toggle",
  "wf-toast",
] as const

const TOAST_TYPES: readonly ToastType[] = [
  "default",
  "success",
  "error",
  "info",
  "warning",
]

/** The wireframe actions an element's attributes ask for, in the order they run. */
export function readActions(
  getAttribute: (name: string) => string | null
): Action[] {
  const actions: Action[] = []
  for (const type of ["close", "open", "toggle"] as const) {
    const targets = getAttribute(`wf-${type}`)
    for (const target of targets?.split(/\s+/).filter(Boolean) ?? [])
      actions.push({ type, target })
  }
  const message = getAttribute("wf-toast")
  if (message) {
    const requested = getAttribute("wf-toast-type")
    const toastType = TOAST_TYPES.find((type) => type === requested)
    actions.push({ type: "toast", message, toastType: toastType ?? "default" })
  }
  return actions
}

/** Open state for every component a page addresses by `id`, shared across islands. */
export function createOpenStore() {
  const states = new Map<string, boolean>()
  const listeners = new Map<string, Set<() => void>>()

  function notify(id: string) {
    listeners.get(id)?.forEach((listener) => listener())
  }

  return {
    has(id: string) {
      return states.has(id)
    },
    get(id: string) {
      return states.get(id) ?? false
    },
    set(id: string, isOpen: boolean) {
      if (states.get(id) === isOpen) return
      states.set(id, isOpen)
      notify(id)
    },
    register(id: string, isOpen: boolean) {
      if (!states.has(id)) states.set(id, isOpen)
    },
    subscribe(id: string, listener: () => void) {
      const set = listeners.get(id) ?? new Set()
      set.add(listener)
      listeners.set(id, set)
      return () => set.delete(listener)
    },
    apply(action: Action) {
      if (action.type === "toast") return
      const next =
        action.type === "toggle"
          ? !this.get(action.target)
          : action.type === "open"
      this.set(action.target, next)
    },
  }
}

export type OpenStore = ReturnType<typeof createOpenStore>
