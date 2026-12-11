"use client"

import * as React from "react"
import {
  createToaster,
  ToastAction as ToastActionPrimitive,
  ToastClose as ToastClosePrimitive,
  ToastDescription as ToastDescriptionPrimitive,
  type ToastOptions,
  Toast as ToastPrimitive,
  ToastRegion as ToastRegionPrimitive,
  ToastTitle as ToastTitlePrimitive,
} from "@ui-sdk/react/toast"
import { cn } from "cn"

import { useToastStack } from "@/registry/bases/ui-sdk/hooks/use-toast-stack"
import { useMergedRef } from "@/registry/bases/ui-sdk/lib/fluid-hover"
import { buttonVariants } from "@/registry/bases/ui-sdk/ui/button"
import { IconPlaceholder } from "@/app/(create)/components/icon-placeholder"

// Fabricator override of the upstream toast, on UI SDK's toaster. Base UI's
// API (contract 1): `toast.add`, `toast.close`, `toast.update` and
// `toast.promise` on a manager, and a Toaster that shows one. The toasts sit
// in UI SDK's top-layer region; as on Base UI, every toast has the same width
// and the stack's sizes and places come from `useToastStack`.

type ToastContent = React.ReactNode

/** A toast as Base UI's manager takes it. */
type ToastManagerOptions = {
  id?: string
  title?: ToastContent
  description?: ToastContent
  type?: string
  /** How long it shows, in ms. 0 keeps it until dismissed. */
  timeout?: number
  priority?: "low" | "high"
  actionProps?: { children?: ToastContent; onClick?: () => void }
  /** Shown instead of the type's icon. `null` shows none. */
  data?: { icon?: ToastContent }
  onClose?: () => void
}

type ToastPromiseMessage<Value> =
  | ToastContent
  | ToastManagerOptions
  | ((value: Value) => ToastContent | ToastManagerOptions)

const TOAST_TYPES = ["success", "error", "info", "warning", "loading"] as const

function toToastType(type: string | undefined) {
  return TOAST_TYPES.find((known) => known === type)
}

function toToastOptions(
  options: ToastManagerOptions
): ToastOptions<ToastContent> {
  const { actionProps } = options
  return {
    id: options.id,
    title: options.title,
    description: options.description,
    type: toToastType(options.type),
    duration: options.timeout === 0 ? Infinity : options.timeout,
    priority: options.priority === "high" ? "assertive" : undefined,
    data: options.data,
    action:
      actionProps?.children === undefined
        ? undefined
        : {
            label: actionProps.children,
            onAction: () => actionProps.onClick?.(),
          },
    onDismiss: options.onClose ? () => options.onClose?.() : undefined,
  }
}

function isManagerOptions(
  message: ToastContent | ToastManagerOptions
): message is ToastManagerOptions {
  return (
    typeof message === "object" &&
    message !== null &&
    !React.isValidElement(message) &&
    !(Symbol.iterator in message) &&
    !(message instanceof Promise)
  )
}

function toMessage(message: ToastContent | ToastManagerOptions) {
  return isManagerOptions(message) ? toToastOptions(message) : message
}

function toPromiseMessage<Value>(message: ToastPromiseMessage<Value>) {
  if (typeof message !== "function") return toMessage(message)
  return (value: Value) => toMessage(message(value))
}

function createToastManager() {
  const toaster = createToaster<ToastContent>()
  return {
    toaster,
    add: (options: ToastManagerOptions) => toaster(toToastOptions(options)),
    close: (id?: string) => toaster.dismiss(id),
    update: (id: string, options: ToastManagerOptions) =>
      toaster.update(id, toToastOptions(options)),
    promise: <Value,>(
      promise: Promise<Value>,
      messages: {
        loading: ToastContent | ToastManagerOptions
        success?: ToastPromiseMessage<Value>
        error?: ToastPromiseMessage<unknown>
      }
    ) => {
      toaster.promise(promise, {
        loading: toMessage(messages.loading),
        success:
          messages.success === undefined
            ? undefined
            : toPromiseMessage(messages.success),
        error:
          messages.error === undefined
            ? undefined
            : toPromiseMessage(messages.error),
      })
      // Base UI hands the promise back, so a caller can await or catch it.
      return promise
    },
  }
}

type ToastManager = ReturnType<typeof createToastManager>

const toast = createToastManager()

const ToastManagerContext = React.createContext<ToastManager>(toast)

function useToastManager() {
  const manager = React.use(ToastManagerContext)
  const toasts = React.useSyncExternalStore(
    manager.toaster.subscribe,
    manager.toaster.toasts,
    manager.toaster.toasts
  )
  return { ...manager, toasts }
}

function ToastProvider({
  toastManager = toast,
  children,
}: {
  toastManager?: ToastManager
  children?: React.ReactNode
}) {
  return (
    <ToastManagerContext value={toastManager}>{children}</ToastManagerContext>
  )
}

// Base UI's API (contract 1). The region renders in place, in the top layer.
function ToastPortal({ children }: { children?: React.ReactNode }) {
  return children
}

function ToastViewport({
  className,
  ref,
  ...props
}: React.ComponentProps<typeof ToastRegionPrimitive>) {
  const manager = React.use(ToastManagerContext)
  const mergedRef = useMergedRef(useToastStack(), ref)

  return (
    <ToastRegionPrimitive
      ref={mergedRef}
      toaster={manager.toaster}
      className={cn(
        // The region is a popover in the top layer; these undo the
        // browser's popover box.
        "m-0 overflow-visible border-0 bg-transparent p-0",
        "pointer-events-none fixed inset-x-4 top-auto bottom-4 mx-auto w-auto max-w-sm outline-none [--gap:10px] sm:right-4 sm:left-auto sm:mx-0 sm:w-full",
        className
      )}
      {...props}
    />
  )
}

function Toast({
  className,
  ...props
}: React.ComponentProps<typeof ToastPrimitive>) {
  return (
    <ToastPrimitive
      className={cn(
        "cn-toast group/toast pointer-events-auto absolute bottom-0 z-[calc(1000-var(--toast-index))] origin-bottom will-change-transform outline-none select-none",
        // The box `useToastStack` sets. Centred on phones, at the end of the
        // screen above them.
        "left-1/2 h-(--toast-box-height)! w-(--toast-box-width)! max-w-(--toast-width) [--toast-x:-50%] sm:right-0 sm:left-auto sm:[--toast-x:calc(var(--toast-inset,0px)*-1)]",
        "[transform:translate(calc(var(--toast-x)+var(--toast-swipe-x,0px)),calc(var(--toast-y)+var(--toast-swipe-y,0px)))] [--toast-y:calc(var(--toast-stack-offset,0px)*-1)]",
        "data-measuring:h-auto! data-measuring:w-max! data-[measuring=box]:min-w-(--toast-width) data-[measuring=row]:max-w-none",
        // Covers the gap, so the pointer stays on the open stack between toasts.
        "after:absolute after:top-full after:left-0 after:h-[calc(var(--gap)+1px)] after:w-full after:content-['']",
        "data-ending-style:opacity-0 data-starting-style:opacity-0",
        // In from below, out the same way. One leaving an open stack fades in
        // place, and one swiped away keeps going.
        "motion-safe:data-starting-style:[transform:translate(var(--toast-x),100%)_scale(var(--motion-popup-scale))]",
        "motion-safe:data-ending-style:[transform:translate(var(--toast-x),calc(var(--toast-y)+50%))_scale(var(--motion-popup-scale))]",
        "motion-safe:data-expanded:data-ending-style:[transform:translate(var(--toast-x),var(--toast-y))_scale(var(--motion-popup-scale))]",
        "data-ending-style:data-[swipe-direction=down]:[transform:translate(var(--toast-x),calc(var(--toast-y)+var(--toast-swipe-y)+100%))]!",
        "data-ending-style:data-[swipe-direction=up]:[transform:translate(var(--toast-x),calc(var(--toast-y)+var(--toast-swipe-y)-100%))]!",
        "data-ending-style:data-[swipe-direction=left]:[transform:translate(calc(var(--toast-x)+var(--toast-swipe-x)-100%),var(--toast-y))]!",
        "data-ending-style:data-[swipe-direction=right]:[transform:translate(calc(var(--toast-x)+var(--toast-swipe-x)+100%),var(--toast-y))]!",
        "data-swiping:transition-none",
        className
      )}
      {...props}
    />
  )
}

function ToastContent({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="toast-content"
      className={cn(
        // Keeps the width it is going to have, cut to the box around it, so
        // text never wraps again while the toast changes size.
        "cn-toast-content flex w-(--toast-natural-width) items-center group-data-behind-front/toast:opacity-0 group-data-measuring/toast:w-auto",
        className
      )}
      {...props}
    />
  )
}

function ToastTitle({
  className,
  ...props
}: React.ComponentProps<typeof ToastTitlePrimitive>) {
  return (
    <ToastTitlePrimitive
      className={cn("cn-toast-title", className)}
      {...props}
    />
  )
}

function ToastDescription({
  className,
  ...props
}: React.ComponentProps<typeof ToastDescriptionPrimitive>) {
  return (
    <ToastDescriptionPrimitive
      className={cn("cn-toast-description", className)}
      {...props}
    />
  )
}

// The action and close draw as Buttons with UI SDK's own <button>, so they
// keep the `toast-action` and `toast-close` slots the stack and the style map
// read. A rendered Button would name itself `button`. Their classes go
// through `buttonVariants` last, as a Button's do, so they win.
function ToastAction({
  className,
  ...props
}: React.ComponentProps<typeof ToastActionPrimitive>) {
  return (
    <ToastActionPrimitive
      className={cn(
        buttonVariants({
          variant: "secondary",
          className: cn("cn-toast-action shrink-0", className),
        })
      )}
      {...props}
    />
  )
}

function ToastClose({
  className,
  children,
  ...props
}: React.ComponentProps<typeof ToastClosePrimitive>) {
  return (
    <ToastClosePrimitive
      aria-label="Close toast"
      className={cn(
        buttonVariants({
          variant: "ghost",
          size: "icon-xs",
          className: cn(
            "cn-toast-close absolute shrink-0 after:absolute after:-inset-2 after:content-['']",
            className
          ),
        })
      )}
      {...props}
    >
      {children ?? (
        <IconPlaceholder
          lucide="XIcon"
          tabler="IconX"
          hugeicons="Cancel01Icon"
          phosphor="XIcon"
          remixicon="RiCloseLine"
          aria-hidden="true"
        />
      )}
    </ToastClosePrimitive>
  )
}

function getTypeIcon(type: string | undefined): React.ReactNode {
  if (type === "success") {
    return (
      <IconPlaceholder
        lucide="CircleCheckIcon"
        tabler="IconCircleCheck"
        hugeicons="CheckmarkCircle02Icon"
        phosphor="CheckCircleIcon"
        remixicon="RiCheckboxCircleLine"
        aria-hidden="true"
      />
    )
  }

  if (type === "info") {
    return (
      <IconPlaceholder
        lucide="InfoIcon"
        tabler="IconInfoCircle"
        hugeicons="InformationCircleIcon"
        phosphor="InfoIcon"
        remixicon="RiInformationLine"
        aria-hidden="true"
      />
    )
  }

  if (type === "warning") {
    return (
      <IconPlaceholder
        lucide="TriangleAlertIcon"
        tabler="IconAlertTriangle"
        hugeicons="Alert02Icon"
        phosphor="WarningIcon"
        remixicon="RiErrorWarningLine"
        aria-hidden="true"
      />
    )
  }

  if (type === "error") {
    return (
      <IconPlaceholder
        lucide="OctagonXIcon"
        tabler="IconAlertOctagon"
        hugeicons="MultiplicationSignCircleIcon"
        phosphor="XCircleIcon"
        remixicon="RiCloseCircleLine"
        aria-hidden="true"
      />
    )
  }

  if (type === "loading") {
    return (
      <IconPlaceholder
        lucide="Loader2Icon"
        tabler="IconLoader"
        hugeicons="Loading03Icon"
        phosphor="SpinnerIcon"
        remixicon="RiLoaderLine"
        className="animate-spin"
        aria-hidden="true"
      />
    )
  }

  return null
}

function ToastIcon({
  type,
  icon = getTypeIcon(type),
}: {
  type: string | undefined
  /** Shown instead of the type's icon. `null` shows none. */
  icon?: React.ReactNode
}) {
  if (!icon) {
    return null
  }

  return (
    <span
      data-slot="toast-icon"
      className={cn("cn-toast-icon shrink-0 [&_svg]:pointer-events-none")}
    >
      {icon}
    </span>
  )
}

function isToastIconData(data: unknown): data is { icon: ToastContent } {
  return typeof data === "object" && data !== null && "icon" in data
}

function Toaster({
  children,
  toastManager = toast,
  limit,
}: {
  children?: React.ReactNode
  toastManager?: ToastManager
  /** How many toasts show at once. */
  limit?: number
}) {
  return (
    <ToastProvider toastManager={toastManager}>
      {children}
      <ToastViewport maxVisible={limit}>
        {(toastItem) => (
          <Toast>
            <ToastContent>
              <ToastIcon
                type={toastItem.type}
                icon={
                  isToastIconData(toastItem.data)
                    ? toastItem.data.icon
                    : undefined
                }
              />
              <div
                data-slot="toast-body"
                className="cn-toast-body flex min-w-0 flex-1 items-center group-data-stacked/toast:flex-col group-data-stacked/toast:items-start"
              >
                <div
                  data-slot="toast-message"
                  className="cn-toast-message flex min-w-0 flex-1 flex-col"
                >
                  <ToastTitle />
                  <ToastDescription />
                </div>
                <ToastAction />
              </div>
            </ToastContent>
            <ToastClose />
          </Toast>
        )}
      </ToastViewport>
    </ToastProvider>
  )
}

export {
  Toaster,
  Toast,
  ToastAction,
  ToastClose,
  ToastContent,
  ToastDescription,
  ToastPortal,
  ToastProvider,
  ToastTitle,
  ToastViewport,
  createToastManager,
  toast,
  useToastManager,
}
