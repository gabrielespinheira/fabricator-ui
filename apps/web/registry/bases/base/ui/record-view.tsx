"use client"

// Record View: one record beside, over or instead of what it was opened from.
// Beside, it isn't modal: the board behind stays live, and opening another card
// swaps what is inside. Switching modes keeps the same dialog, so what is being
// edited stays.
import * as React from "react"
import { Dialog as DialogPrimitive } from "@base-ui/react/dialog"
import { cn } from "cn"

import { useRecordViewContext } from "@/registry/bases/base/hooks/use-record-view"
import { isTypingTarget } from "@/registry/bases/base/lib/keyboard-model"
import { useDensity } from "@/registry/bases/base/ui/density"
import {
  Dialog,
  DialogOverlay,
  DialogPortal,
  DialogTitle,
} from "@/registry/bases/base/ui/dialog"
import {
  RecordViewLayout,
  RecordViewPieces,
  type RecordViewProps as RecordViewOwnProps,
  RecordViewRoot,
} from "@/registry/bases/base/ui/record-view-parts"

/** A pointer leaves focus on the card it pressed, so arrows keep moving along the board. */
function isKeyboardOpen() {
  return !!document.activeElement?.matches(":focus-visible")
}

type RecordViewSurfaceProps = Omit<React.ComponentProps<"div">, "ref" | "title">

/**
 * What the record opens in: a panel, a dialog or the whole window, by mode. It
 * answers the commands' shortcuts while the focus is inside it, and never
 * while someone types.
 */
function RecordViewSurface({
  className,
  style,
  onKeyDown,
  children,
  ...props
}: RecordViewSurfaceProps) {
  const view = useRecordViewContext()
  const { isOpen, mode, centerSize, title, titlePlaceholder, width } = view
  const density = useDensity()
  const surface = React.useRef<HTMLDivElement>(null)
  function pressKey(event: React.KeyboardEvent<HTMLDivElement>) {
    onKeyDown?.(event)
    const { target, currentTarget, nativeEvent } = event
    if (event.defaultPrevented || isTypingTarget(target)) return
    // A menu of the header is elsewhere in the page, with keys of its own.
    if (!(target instanceof Node) || !currentTarget.contains(target)) return
    if (view.runShortcut(nativeEvent, { source: "key" })) event.preventDefault()
  }
  return (
    <Dialog
      open={isOpen}
      onOpenChange={(open, { reason }) => {
        if (open) view.setOpen(true)
        else
          view.runCommand("close", {
            source: reason === "escape-key" ? "key" : "pointer",
          })
      }}
      modal={mode !== "side"}
      disablePointerDismissal={mode === "side"}
    >
      <DialogPortal>
        {mode === "center" && <DialogOverlay />}
        <DialogPrimitive.Popup
          data-slot="record-view-surface"
          {...props}
          data-density={density}
          data-mode={mode}
          data-size={centerSize}
          initialFocus={() =>
            mode !== "side" || isKeyboardOpen() ? surface.current : false
          }
          ref={surface}
          tabIndex={-1}
          className={cn(
            "cn-record-view fixed z-50 flex flex-col overflow-hidden outline-none",
            className
          )}
          style={
            width === undefined
              ? style
              : ({
                  ...style,
                  "--record-view-width": `${width}px`,
                } as React.CSSProperties)
          }
          onKeyDown={pressKey}
        >
          <DialogTitle className="sr-only">
            {title || titlePlaceholder}
          </DialogTitle>
          <RecordViewLayout>{children}</RecordViewLayout>
        </DialogPrimitive.Popup>
      </DialogPortal>
    </Dialog>
  )
}

type RecordViewProps = RecordViewOwnProps &
  Omit<RecordViewSurfaceProps, keyof RecordViewOwnProps>

/** The whole view. The parts under it are what it's made of. */
function RecordView({
  open,
  onOpenChange,
  mode,
  onModeChange,
  recordId,
  title,
  onTitleChange,
  titlePlaceholder,
  titleMaxLength,
  state,
  isReadOnly,
  onRetry,
  onCopyLink,
  centerSize,
  width,
  defaultWidth,
  onWidthChange,
  minWidth,
  maxWidth,
  isResizable,
  commands,
  labels,
  locale,
  context,
  description,
  actions,
  cover,
  aside,
  children,
  footer,
  loading,
  missing,
  error,
  ...surface
}: RecordViewProps) {
  return (
    <RecordViewRoot
      open={open}
      onOpenChange={onOpenChange}
      mode={mode}
      onModeChange={onModeChange}
      recordId={recordId}
      title={title}
      onTitleChange={onTitleChange}
      titlePlaceholder={titlePlaceholder}
      titleMaxLength={titleMaxLength}
      state={state}
      isReadOnly={isReadOnly}
      onRetry={onRetry}
      onCopyLink={onCopyLink}
      centerSize={centerSize}
      width={width}
      defaultWidth={defaultWidth}
      onWidthChange={onWidthChange}
      minWidth={minWidth}
      maxWidth={maxWidth}
      isResizable={isResizable}
      commands={commands}
      labels={labels}
      locale={locale}
    >
      <RecordViewSurface {...surface}>
        <RecordViewPieces
          context={context}
          description={description}
          actions={actions}
          cover={cover}
          aside={aside}
          footer={footer}
          loading={loading}
          missing={missing}
          error={error}
        >
          {children}
        </RecordViewPieces>
      </RecordViewSurface>
    </RecordViewRoot>
  )
}

export {
  isTypingTarget,
  RecordView,
  RecordViewSurface,
  type RecordViewProps,
  type RecordViewSurfaceProps,
}
export {
  RecordViewActions,
  RecordViewAside,
  RecordViewBody,
  RecordViewColumns,
  RecordViewCommandButton,
  RecordViewContent,
  RecordViewCover,
  RecordViewCoverArea,
  RecordViewError,
  RecordViewFooter,
  RecordViewHeader,
  RecordViewHeaderContext,
  RecordViewLoading,
  RecordViewMain,
  RecordViewMessage,
  RecordViewMissing,
  RecordViewModeMenu,
  RecordViewResizeHandle,
  RecordViewRoot,
  RecordViewSection,
  RecordViewState,
  RecordViewTitle,
  type RecordViewMode,
  type RecordViewRootProps,
} from "@/registry/bases/base/ui/record-view-parts"
export {
  RECORD_VIEW_LABELS,
  type RecordViewLabels,
} from "@/registry/bases/base/lib/record-view-labels"
export {
  useRecordView,
  useRecordViewContext,
  type RecordViewCommandContext,
  type RecordViewCommands,
  type RecordViewController,
  type UseRecordViewOptions,
} from "@/registry/bases/base/hooks/use-record-view"
