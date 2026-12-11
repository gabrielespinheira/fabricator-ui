"use client"

import * as React from "react"
import {
  DialogBackdrop as DialogBackdropPrimitive,
  DialogClose as DialogClosePrimitive,
  DialogContent as DialogContentPrimitive,
  DialogDescription as DialogDescriptionPrimitive,
  Dialog as DialogPrimitive,
  DialogTitle as DialogTitlePrimitive,
  DialogTrigger as DialogTriggerPrimitive,
} from "@ui-sdk/react/dialog"
import { cn } from "cn"

import {
  toFinalFocus,
  toInitialFocus,
  type WithPopupDialect,
} from "@/registry/bases/ui-sdk/lib/popup-dialect"
import { Button } from "@/registry/bases/ui-sdk/ui/button"
import { useDensity } from "@/registry/bases/ui-sdk/ui/density"
import { IconPlaceholder } from "@/app/(create)/components/icon-placeholder"

// Fabricator override of the upstream dialog: the content takes the density of
// the nearest DensityProvider (registry/fabricator/density.ts). UI SDK opens it
// in the browser's top layer, so there is no portal and no z-index.

// Base UI's API (contract 1): `disablePointerDismissal` keeps an outside
// press from closing it.
function Dialog({
  disablePointerDismissal,
  closeOnOutsidePress,
  ...props
}: React.ComponentProps<typeof DialogPrimitive> & {
  disablePointerDismissal?: boolean
}) {
  return (
    <DialogPrimitive
      closeOnOutsidePress={
        closeOnOutsidePress ??
        (disablePointerDismissal === undefined
          ? undefined
          : !disablePointerDismissal)
      }
      {...props}
    />
  )
}

function DialogTrigger({
  ...props
}: React.ComponentProps<typeof DialogTriggerPrimitive>) {
  return <DialogTriggerPrimitive {...props} />
}

// Base UI's API (contract 1). The content renders in place, in the top layer.
function DialogPortal({ children }: { children?: React.ReactNode }) {
  return children
}

function DialogClose({
  ...props
}: React.ComponentProps<typeof DialogClosePrimitive>) {
  return <DialogClosePrimitive {...props} />
}

function DialogOverlay({
  className,
  ...props
}: React.ComponentProps<typeof DialogBackdropPrimitive>) {
  return (
    <DialogBackdropPrimitive
      className={cn("cn-dialog-overlay fixed inset-0 isolate", className)}
      {...props}
    />
  )
}

function DialogContent({
  className,
  children,
  showCloseButton = true,
  initialFocus,
  finalFocus,
  ...props
}: WithPopupDialect<
  Omit<React.ComponentProps<typeof DialogContentPrimitive>, "children">,
  "initialFocus" | "finalFocus"
> & {
  children?: React.ReactNode
  showCloseButton?: boolean
}) {
  const density = useDensity()

  return (
    <>
      <DialogOverlay />
      <DialogContentPrimitive
        initialFocus={toInitialFocus(initialFocus)}
        finalFocus={toFinalFocus(finalFocus)}
        data-density={density}
        className={cn(
          "cn-dialog-content fixed top-1/2 left-1/2 w-full -translate-x-1/2 -translate-y-1/2 outline-none",
          className
        )}
        {...props}
      >
        {children}
        {showCloseButton && (
          <DialogClosePrimitive
            render={
              <Button
                variant="ghost"
                className="cn-dialog-close"
                size="icon-sm"
              />
            }
          >
            <IconPlaceholder
              lucide="XIcon"
              tabler="IconX"
              hugeicons="Cancel01Icon"
              phosphor="XIcon"
              remixicon="RiCloseLine"
            />
            <span className="sr-only">Close</span>
          </DialogClosePrimitive>
        )}
      </DialogContentPrimitive>
    </>
  )
}

function DialogHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="dialog-header"
      className={cn("cn-dialog-header flex flex-col", className)}
      {...props}
    />
  )
}

function DialogFooter({
  className,
  showCloseButton = false,
  children,
  ...props
}: React.ComponentProps<"div"> & {
  showCloseButton?: boolean
}) {
  return (
    <div
      data-slot="dialog-footer"
      className={cn(
        "cn-dialog-footer flex flex-col-reverse gap-2 sm:flex-row sm:justify-end",
        className
      )}
      {...props}
    >
      {children}
      {showCloseButton && (
        <DialogClosePrimitive render={<Button variant="outline" />}>
          Close
        </DialogClosePrimitive>
      )}
    </div>
  )
}

function DialogTitle({
  className,
  ...props
}: React.ComponentProps<typeof DialogTitlePrimitive>) {
  return (
    <DialogTitlePrimitive
      className={cn("cn-dialog-title cn-font-heading", className)}
      {...props}
    />
  )
}

function DialogDescription({
  className,
  ...props
}: React.ComponentProps<typeof DialogDescriptionPrimitive>) {
  return (
    <DialogDescriptionPrimitive
      className={cn("cn-dialog-description", className)}
      {...props}
    />
  )
}

export {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogOverlay,
  DialogPortal,
  DialogTitle,
  DialogTrigger,
}
