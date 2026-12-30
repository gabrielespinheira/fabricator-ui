"use client"

// What an agent proposes on a Canvas, to step through and accept or turn down.
// The bar sits over the canvas and holds one change at a time; the list shows
// them all, from the bar, in a sheet on a phone or in a panel of the app's.
//
// The tools an agent calls, the rules its changes go through and what an accept
// does are in lib/canvas-agent-model.ts, shared with React Native.
import * as React from "react"
import { cn } from "cn"

import { useIsMobile } from "@/registry/bases/__base__/hooks/use-mobile"
import {
  CANVAS_AGENT_LABELS,
  type CanvasAgentLabels,
  type CanvasProposal,
  type CanvasProposalChange,
  type CanvasProposals,
  createCanvasAgentTools,
  getCanvasProposals,
} from "@/registry/bases/__base__/lib/canvas-agent-model"
import { type CanvasController } from "@/registry/bases/__base__/lib/canvas-controller"
import { diffCanvas } from "@/registry/bases/__base__/lib/canvas-diff"
import { type CanvasPanelPosition } from "@/registry/bases/__base__/lib/canvas-viewport"
import { useLabels } from "@/registry/bases/__base__/lib/locale"
import { useTrackedSelector } from "@/registry/bases/__base__/lib/tracked-store"
import { Button } from "@/registry/bases/__base__/ui/button"
import { CanvasPanel } from "@/registry/bases/__base__/ui/canvas"
import { useCanvasContext } from "@/registry/bases/__base__/ui/canvas-context"
import { CANVAS_ICONS } from "@/registry/bases/__base__/ui/canvas-icons"
import { type CanvasPartProps } from "@/registry/bases/__base__/ui/canvas-panels"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/registry/bases/__base__/ui/popover"
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/registry/bases/__base__/ui/sheet"
import { IconPlaceholder } from "@/app/(create)/components/icon-placeholder"

const ICONS = {
  change: (
    <IconPlaceholder
      lucide="PencilIcon"
      tabler="IconPencil"
      hugeicons="PencilEdit01Icon"
      phosphor="PencilSimpleIcon"
      remixicon="RiPencilLine"
      aria-hidden
    />
  ),
  accept: (
    <IconPlaceholder
      lucide="CheckIcon"
      tabler="IconCheck"
      hugeicons="Tick02Icon"
      phosphor="CheckIcon"
      remixicon="RiCheckLine"
      aria-hidden
    />
  ),
  reject: (
    <IconPlaceholder
      lucide="XIcon"
      tabler="IconX"
      hugeicons="Cancel01Icon"
      phosphor="XIcon"
      remixicon="RiCloseLine"
      aria-hidden
    />
  ),
  refused: (
    <IconPlaceholder
      lucide="BanIcon"
      tabler="IconBan"
      hugeicons="UnavailableIcon"
      phosphor="ProhibitIcon"
      remixicon="RiForbidLine"
      aria-hidden
    />
  ),
  previous: (
    <IconPlaceholder
      lucide="ChevronLeftIcon"
      tabler="IconChevronLeft"
      hugeicons="ArrowLeft01Icon"
      phosphor="CaretLeftIcon"
      remixicon="RiArrowLeftSLine"
      aria-hidden
      className="rtl:rotate-180"
    />
  ),
  next: (
    <IconPlaceholder
      lucide="ChevronRightIcon"
      tabler="IconChevronRight"
      hugeicons="ArrowRight01Icon"
      phosphor="CaretRightIcon"
      remixicon="RiArrowRightSLine"
      aria-hidden
      className="rtl:rotate-180"
    />
  ),
}

function getChangeIcon({ kind, state }: CanvasProposalChange) {
  if (state === "accepted") return ICONS.accept
  if (state === "rejected") return ICONS.reject
  if (state === "refused") return ICONS.refused
  return {
    add: CANVAS_ICONS.add,
    change: ICONS.change,
    connect: CANVAS_ICONS.connect,
    remove: CANVAS_ICONS.delete,
  }[kind]
}

/** What became of a change, or what it does while that's open. */
function getChangeNote(
  { state, description, reason }: CanvasProposalChange,
  labels: CanvasAgentLabels
) {
  if (state === "accepted") return labels.accepted
  if (state === "rejected") return labels.rejected
  if (state === "refused") return labels.leftOut(reason ?? "")
  return description
}

type CanvasAgentPartProps = CanvasPartProps & {
  /** Words of your own, over the English ones. */
  labels?: Partial<CanvasAgentLabels>
}

type CanvasProposalState = CanvasProposal &
  Omit<CanvasProposals, "store" | "setLabels"> & {
    /** The change being looked at, and where it is among the open ones. */
    current: CanvasProposalChange | null
    at: number
    openCount: number
    /** False while the canvas can only be viewed. */
    canAccept: boolean
  }

const isSame = (proposal: CanvasProposal) => proposal

/** What an agent proposed on a canvas, and how to settle it. */
function useCanvasProposals(
  controller?: CanvasController
): CanvasProposalState {
  const canvas = useCanvasContext("useCanvasProposals", controller)
  const {
    store,
    setLabels: _setLabels,
    ...actions
  } = getCanvasProposals(canvas)
  const proposal = useTrackedSelector(store, isSame)
  const open = proposal.changes.filter(({ state }) => state === "open")
  const at = open.findIndex(({ id }) => id === proposal.currentId)
  return {
    ...proposal,
    ...actions,
    current: open[at] ?? null,
    at,
    openCount: open.length,
    canAccept: canvas.isEditable,
  }
}

/** The app's words, for what's drawn and for what the canvas says out loud. */
function useAgentLabels(
  canvas: CanvasController,
  own: Partial<CanvasAgentLabels> | undefined
) {
  const labels = useLabels(CANVAS_AGENT_LABELS, own)
  React.useLayoutEffect(() => {
    if (labels !== CANVAS_AGENT_LABELS)
      getCanvasProposals(canvas).setLabels(labels)
  }, [canvas, labels])
  return labels
}

// MARK: The list

/** Every change with what it does or what became of it. Press one to see it. */
function CanvasProposalList({
  controller,
  labels: ownLabels,
  onShow,
  className,
  ...props
}: Omit<React.ComponentProps<"ul">, "children"> &
  CanvasAgentPartProps & {
    /** One was pressed, and the canvas goes to it. */
    onShow?: (change: CanvasProposalChange) => void
  }) {
  const canvas = useCanvasContext("CanvasProposalList", controller)
  const labels = useAgentLabels(canvas, ownLabels)
  const { changes, currentId, show } = useCanvasProposals(canvas)
  if (changes.length === 0) return null
  return (
    <ul
      data-slot="canvas-proposal-list"
      className={cn("cn-canvas-proposal-list flex flex-col", className)}
      {...props}
    >
      {changes.map((change) => {
        const note = getChangeNote(change, labels)
        return (
          <li key={change.id}>
            <button
              type="button"
              data-slot="canvas-proposal-change"
              data-state={change.state}
              aria-current={change.id === currentId || undefined}
              disabled={change.state !== "open"}
              onClick={() => {
                show(change.id)
                onShow?.(change)
              }}
              className="cn-canvas-proposal-change flex w-full text-start"
            >
              <span
                data-kind={change.state === "open" ? change.kind : undefined}
                className="cn-canvas-proposal-icon flex shrink-0 items-center"
              >
                {getChangeIcon(change)}
              </span>
              <span className="min-w-0 flex-1">
                <span className="cn-canvas-proposal-title block">
                  {change.title}
                </span>
                {note && (
                  <span className="cn-canvas-proposal-note block">{note}</span>
                )}
              </span>
            </button>
          </li>
        )
      })}
    </ul>
  )
}

/** The list with the two ways to settle it whole, for the bar to open. */
function CanvasProposalMenu({
  controller,
  labels,
  onClose,
}: Required<CanvasPartProps> & {
  labels: CanvasAgentLabels
  onClose: () => void
}) {
  const { openCount, canAccept, acceptAll, rejectAll } =
    useCanvasProposals(controller)
  return (
    <>
      <CanvasProposalList
        controller={controller}
        labels={labels}
        onShow={onClose}
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain"
      />
      <div className="cn-canvas-proposal-actions flex shrink-0">
        <Button
          variant="outline"
          className="flex-1"
          onClick={() => {
            onClose()
            rejectAll()
          }}
        >
          {labels.rejectAll}
        </Button>
        <Button
          className="flex-1"
          disabled={!canAccept}
          onClick={() => {
            onClose()
            acceptAll()
          }}
        >
          {labels.acceptAll(openCount)}
        </Button>
      </div>
    </>
  )
}

// MARK: The bar

/**
 * One proposed change at a time, over the canvas: what it does, the way to the
 * others, and a button each to take it or turn it down. It's there while
 * something waits for an answer.
 */
function CanvasProposalBar({
  controller,
  labels: ownLabels,
  position = "top-center",
  className,
  ...props
}: Omit<React.ComponentProps<"section">, "children"> &
  CanvasAgentPartProps & {
    /** Where on the canvas it sits. */
    position?: CanvasPanelPosition
  }) {
  const canvas = useCanvasContext("CanvasProposalBar", controller)
  const labels = useAgentLabels(canvas, ownLabels)
  const { current, at, openCount, canAccept, accept, reject, acceptAll, step } =
    useCanvasProposals(canvas)
  const isMobile = useIsMobile()
  const [isOpen, setOpen] = React.useState(false)
  const hasFocus = React.useRef(false)
  const isShown = current !== null
  if (isOpen && !isShown) setOpen(false)

  // Focus that was in the bar goes to the canvas when the last one is settled.
  const { api } = canvas
  React.useEffect(() => {
    if (isShown || !hasFocus.current) return
    hasFocus.current = false
    api.focus()
  }, [api, isShown])

  const menu = (
    <CanvasProposalMenu
      controller={canvas}
      labels={labels}
      onClose={() => setOpen(false)}
    />
  )
  const what = current && (
    <>
      <span
        data-kind={current.kind}
        className="cn-canvas-proposal-icon flex shrink-0 items-center"
      >
        {getChangeIcon(current)}
      </span>
      <span className="cn-canvas-proposal-bar-title min-w-0 flex-1 text-start">
        {current.title}{" "}
        <span className="cn-canvas-proposal-count">
          {labels.count(at + 1, openCount)}
        </span>
      </span>
      <span className="sr-only">{labels.seeAll}</span>
    </>
  )
  const whatClassName =
    "cn-canvas-proposal-what flex min-w-0 flex-1 items-center justify-start"

  return (
    <>
      {current && (
        <CanvasPanel
          covers
          position={position}
          className="w-max max-w-[100cqw]"
        >
          <section
            data-slot="canvas-proposal-bar"
            aria-label={labels.proposal}
            onFocus={() => {
              hasFocus.current = true
            }}
            onBlur={() => {
              hasFocus.current = false
            }}
            className={cn(
              "cn-canvas-proposal-bar flex min-w-0 items-center",
              className
            )}
            {...props}
          >
            {isMobile ? (
              <Button
                variant="ghost"
                aria-haspopup="dialog"
                aria-expanded={isOpen}
                onClick={() => setOpen(true)}
                className={whatClassName}
              >
                {what}
              </Button>
            ) : (
              <Popover open={isOpen} onOpenChange={setOpen}>
                <PopoverTrigger
                  render={<Button variant="ghost" className={whatClassName} />}
                >
                  {what}
                </PopoverTrigger>
                <PopoverContent
                  align="start"
                  sideOffset={8}
                  aria-label={labels.proposal}
                  className="cn-canvas-proposal-popover"
                >
                  {menu}
                </PopoverContent>
              </Popover>
            )}
            {openCount > 1 && (
              <span className="flex shrink-0">
                <Button
                  variant="ghost"
                  size="icon-sm"
                  className="cn-canvas-proposal-step"
                  aria-label={labels.previous}
                  onClick={() => step(-1)}
                >
                  {ICONS.previous}
                </Button>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  className="cn-canvas-proposal-step"
                  aria-label={labels.next}
                  onClick={() => step(1)}
                >
                  {ICONS.next}
                </Button>
              </span>
            )}
            <Button
              variant="ghost"
              size="sm"
              onClick={() => reject()}
              className="cn-canvas-proposal-settle shrink-0"
            >
              {ICONS.reject}
              <span>{labels.reject}</span>
            </Button>
            <Button
              variant={openCount > 1 ? "outline" : "default"}
              size="sm"
              disabled={!canAccept}
              onClick={() => accept()}
              className="cn-canvas-proposal-settle shrink-0"
            >
              {ICONS.accept}
              <span>{labels.accept}</span>
            </Button>
            {openCount > 1 && (
              <Button
                size="sm"
                disabled={!canAccept}
                onClick={acceptAll}
                className="cn-canvas-proposal-all shrink-0"
              >
                {labels.acceptAll(openCount)}
              </Button>
            )}
          </section>
        </CanvasPanel>
      )}
      {isMobile && (
        <Sheet open={isOpen} onOpenChange={setOpen}>
          <SheetContent side="bottom" className="cn-canvas-proposal-sheet">
            <SheetHeader>
              <SheetTitle>{labels.proposal}</SheetTitle>
            </SheetHeader>
            {menu}
          </SheetContent>
        </Sheet>
      )}
    </>
  )
}

export {
  CanvasProposalBar,
  CanvasProposalList,
  createCanvasAgentTools,
  diffCanvas,
  useCanvasProposals,
}
export type {
  CanvasAgentLabels,
  CanvasAgentTool,
  CanvasAgentTools,
  CanvasProposal,
  CanvasProposalChange,
} from "@/registry/bases/__base__/lib/canvas-agent-model"
export type { CanvasDiff } from "@/registry/bases/__base__/lib/canvas-diff"
