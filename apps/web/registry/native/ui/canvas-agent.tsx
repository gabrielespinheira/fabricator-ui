// What an agent proposes on a Canvas, to step through and accept or turn down.
// The bar sits over the canvas and holds one change at a time; the list shows
// them all, from the bar, in a sheet on a phone or in a panel of the app's.
//
// The tools an agent calls, the rules its changes go through and what an accept
// does are in lib/canvas-agent-model.ts, shared with the website.
import * as React from "react"
import {
  BanIcon,
  CheckIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  PencilIcon,
  XIcon,
} from "@fabricator-ui/icons-react-native"
import { cva } from "class-variance-authority"
import { cn } from "cn"
import { Pressable, ScrollView, useWindowDimensions, View } from "react-native"

import {
  CANVAS_AGENT_LABELS,
  type CanvasAgentLabels,
  type CanvasProposal,
  type CanvasProposalChange,
  type CanvasProposals,
  createCanvasAgentTools,
  getCanvasProposals,
} from "@/registry/fabricator/shared/lib/canvas-agent-model"
import { type CanvasController } from "@/registry/fabricator/shared/lib/canvas-controller"
import { diffCanvas } from "@/registry/fabricator/shared/lib/canvas-diff"
import { type CanvasPanelPosition } from "@/registry/fabricator/shared/lib/canvas-viewport"
import { useLabels } from "@/registry/fabricator/shared/lib/locale"
import { useTrackedSelector } from "@/registry/fabricator/shared/lib/tracked-store"
import { useIsMobile } from "@/registry/native/hooks/use-mobile"
import { SheetSurfaceScrollView } from "@/registry/native/lib/sheet-surface"
import { Button } from "@/registry/native/ui/button"
import { CanvasPanel } from "@/registry/native/ui/canvas"
import {
  useCanvasContext,
  useIsNarrow,
} from "@/registry/native/ui/canvas-context"
import { CANVAS_ICONS } from "@/registry/native/ui/canvas-icons"
import { type CanvasPartProps } from "@/registry/native/ui/canvas-panels"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/registry/native/ui/popover"
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/registry/native/ui/sheet"
import { Text, TextStyle } from "@/registry/native/ui/text"

const ICONS = {
  change: <PencilIcon />,
  accept: <CheckIcon />,
  reject: <XIcon />,
  refused: <BanIcon />,
  previous: <ChevronLeftIcon />,
  next: <ChevronRightIcon />,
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

/** The colours the canvas draws them in, so the icon says which one it is. */
const proposalIconVariants = cva("cn-canvas-proposal-icon", {
  variants: {
    kind: {
      add: "cn-canvas-proposal-icon-add",
      change: "cn-canvas-proposal-icon-change",
      connect: "cn-canvas-proposal-icon-add",
      remove: "cn-canvas-proposal-icon-remove",
      settled: "",
    },
  },
})

function ProposalIcon({ change }: { change: CanvasProposalChange }) {
  return (
    <TextStyle
      className={proposalIconVariants({
        kind: change.state === "open" ? change.kind : "settled",
      })}
    >
      {getChangeIcon(change)}
    </TextStyle>
  )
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
}: Omit<React.ComponentProps<typeof View>, "children"> &
  CanvasAgentPartProps & {
    /** One was pressed, and the canvas goes to it. */
    onShow?: (change: CanvasProposalChange) => void
  }) {
  const canvas = useCanvasContext("CanvasProposalList", controller)
  const labels = useAgentLabels(canvas, ownLabels)
  const { changes, currentId, show } = useCanvasProposals(canvas)
  if (changes.length === 0) return null
  return (
    <View
      role="list"
      data-slot="canvas-proposal-list"
      className={cn("cn-canvas-proposal-list", className)}
      {...props}
    >
      {changes.map((change) => {
        const note = getChangeNote(change, labels)
        return (
          <Pressable
            key={change.id}
            accessibilityRole="button"
            accessibilityState={{ selected: change.id === currentId }}
            disabled={change.state !== "open"}
            onPress={() => {
              show(change.id)
              onShow?.(change)
            }}
            data-slot="canvas-proposal-change"
            data-state={change.state}
            data-current={change.id === currentId}
            className="cn-canvas-proposal-change flex-row"
          >
            <View className="cn-canvas-proposal-mark justify-center">
              <ProposalIcon change={change} />
            </View>
            <View className="min-w-0 flex-1">
              <Text
                data-state={change.state}
                className="cn-canvas-proposal-title"
              >
                {change.title}
              </Text>
              {note ? (
                <Text className="cn-canvas-proposal-note">{note}</Text>
              ) : null}
            </View>
          </Pressable>
        )
      })}
    </View>
  )
}

/** The two ways to settle it whole, under the list the bar opens. */
function CanvasProposalActions({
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
    <View className="cn-canvas-proposal-actions shrink-0 flex-row">
      <Button
        variant="outline"
        className="flex-1"
        onPress={() => {
          onClose()
          rejectAll()
        }}
      >
        {labels.rejectAll}
      </Button>
      <Button
        className="flex-1"
        disabled={!canAccept}
        onPress={() => {
          onClose()
          acceptAll()
        }}
      >
        {labels.acceptAll(openCount)}
      </Button>
    </View>
  )
}

// MARK: The bar

/** What the change does. A press opens the list of all of them. */
function ProposalSummary({
  labels,
  isOpen,
  ...props
}: React.ComponentProps<typeof Pressable> & {
  labels: CanvasAgentLabels
  isOpen: boolean
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityHint={labels.seeAll}
      accessibilityState={{ expanded: isOpen }}
      className="cn-canvas-proposal-what min-w-0 flex-1 flex-row items-center"
      {...props}
    />
  )
}

/** How much of a phone's screen the list may take before it scrolls. */
const SHEET_SHARE = 0.7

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
}: Omit<React.ComponentProps<typeof View>, "children"> &
  CanvasAgentPartProps & {
    /** Where on the canvas it sits. */
    position?: CanvasPanelPosition
  }) {
  const canvas = useCanvasContext("CanvasProposalBar", controller)
  const labels = useAgentLabels(canvas, ownLabels)
  const { current, at, openCount, canAccept, accept, reject, acceptAll, step } =
    useCanvasProposals(canvas)
  const isMobile = useIsMobile()
  const isNarrow = useIsNarrow()
  const { height } = useWindowDimensions()
  const [isOpen, setOpen] = React.useState(false)
  if (isOpen && !current) setOpen(false)

  const close = () => setOpen(false)
  const list = (
    <CanvasProposalList controller={canvas} labels={labels} onShow={close} />
  )
  const actions = (
    <CanvasProposalActions
      controller={canvas}
      labels={labels}
      onClose={close}
    />
  )
  const what = current && (
    <>
      <ProposalIcon change={current} />
      <Text className="cn-canvas-proposal-bar-title min-w-0 flex-1">
        {current.title}{" "}
        <Text className="cn-canvas-proposal-count">
          {labels.count(at + 1, openCount)}
        </Text>
      </Text>
    </>
  )

  return (
    <>
      {current && (
        <CanvasPanel
          covers
          position={position}
          className="cn-canvas-proposal-panel w-full"
        >
          <View
            data-slot="canvas-proposal-bar"
            role="region"
            accessibilityLabel={labels.proposal}
            className={cn(
              "cn-canvas-proposal-bar min-w-0 flex-1 flex-row items-center",
              className
            )}
            {...props}
          >
            {isMobile ? (
              <ProposalSummary
                labels={labels}
                isOpen={isOpen}
                onPress={() => setOpen(true)}
              >
                {what}
              </ProposalSummary>
            ) : (
              // The popover's own view takes the room, or the title has none.
              <Popover
                open={isOpen}
                onOpenChange={setOpen}
                className="min-w-0 flex-1 flex-row"
              >
                <PopoverTrigger
                  render={<ProposalSummary labels={labels} isOpen={isOpen} />}
                >
                  {what}
                </PopoverTrigger>
                <PopoverContent
                  align="start"
                  sideOffset={8}
                  accessibilityLabel={labels.proposal}
                  className="cn-canvas-proposal-popover"
                >
                  <ScrollView
                    className="shrink grow-0"
                    style={{ maxHeight: height / 2 }}
                  >
                    {list}
                  </ScrollView>
                  {actions}
                </PopoverContent>
              </Popover>
            )}
            {openCount > 1 && (
              <View className="shrink-0 flex-row">
                <Button
                  variant="ghost"
                  size="icon-sm"
                  className="cn-canvas-proposal-step"
                  accessibilityLabel={labels.previous}
                  onPress={() => step(-1)}
                >
                  {ICONS.previous}
                </Button>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  className="cn-canvas-proposal-step"
                  accessibilityLabel={labels.next}
                  onPress={() => step(1)}
                >
                  {ICONS.next}
                </Button>
              </View>
            )}
            {/* Words where there's room; on a narrow canvas the icon says it,
                and taking them all moves into the list. */}
            <Button
              variant="ghost"
              size={isNarrow ? "icon-sm" : "sm"}
              accessibilityLabel={labels.reject}
              onPress={() => reject()}
              className="shrink-0"
            >
              {isNarrow ? ICONS.reject : labels.reject}
            </Button>
            <Button
              variant={openCount > 1 ? "outline" : "default"}
              size={isNarrow ? "icon-sm" : "sm"}
              accessibilityLabel={labels.accept}
              disabled={!canAccept}
              onPress={() => accept()}
              className="shrink-0"
            >
              {isNarrow ? ICONS.accept : labels.accept}
            </Button>
            {openCount > 1 && !isNarrow && (
              <Button
                size="sm"
                disabled={!canAccept}
                onPress={acceptAll}
                className="shrink-0"
              >
                {labels.acceptAll(openCount)}
              </Button>
            )}
          </View>
        </CanvasPanel>
      )}
      {isMobile && (
        <Sheet open={isOpen} onOpenChange={setOpen}>
          <SheetContent
            side="bottom"
            className="cn-canvas-proposal-sheet"
            style={{ maxHeight: height * SHEET_SHARE }}
          >
            <SheetHeader>
              <SheetTitle>{labels.proposal}</SheetTitle>
            </SheetHeader>
            <SheetSurfaceScrollView className="shrink grow-0">
              <View className="cn-canvas-proposal-sheet-list">{list}</View>
            </SheetSurfaceScrollView>
            <View className="cn-canvas-proposal-sheet-actions">{actions}</View>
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
} from "@/registry/fabricator/shared/lib/canvas-agent-model"
export type { CanvasDiff } from "@/registry/fabricator/shared/lib/canvas-diff"
