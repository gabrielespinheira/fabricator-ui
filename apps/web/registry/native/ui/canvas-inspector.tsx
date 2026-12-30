// What's selected on a Canvas, as rows to change it: a node's fields from its
// kind, the ones several share, a part's own or a line's look. Beside the
// canvas it's a panel; on a phone it opens over it as a sheet, from Change in
// the bar over the selection.
//
// The rows and what a change does are in lib/canvas-inspector-model.ts, shared
// with the website.
import * as React from "react"
import { cn } from "cn"
import { Pressable, ScrollView, useWindowDimensions, View } from "react-native"

import { useCanvasValue } from "@/registry/fabricator/shared/hooks/use-canvas"
import { useControl } from "@/registry/fabricator/shared/hooks/use-controls"
import {
  type CanvasController,
  type CanvasInspectorPort,
} from "@/registry/fabricator/shared/lib/canvas-controller"
import {
  applyInspection,
  CANVAS_INSPECTOR_LABELS,
  type CanvasInspection,
  type CanvasInspectorLabels,
  getInspection,
  getInspectionSources,
} from "@/registry/fabricator/shared/lib/canvas-inspector-model"
import { CANVAS_COLORS } from "@/registry/fabricator/shared/lib/canvas-labels"
import { type CanvasNode } from "@/registry/fabricator/shared/lib/canvas-model"
import { useLabels } from "@/registry/fabricator/shared/lib/locale"
import { useIsMobile } from "@/registry/native/hooks/use-mobile"
import { useFeedback } from "@/registry/native/lib/feedback"
import { SheetSurfaceScrollView } from "@/registry/native/lib/sheet-surface"
import {
  CanvasContext,
  useCanvasContext,
} from "@/registry/native/ui/canvas-context"
import { CanvasSwatch } from "@/registry/native/ui/canvas-icons"
import {
  CanvasFlatContext,
  CanvasIssues,
  type CanvasPartProps,
} from "@/registry/native/ui/canvas-panels"
import { Controls } from "@/registry/native/ui/controls"
import { ControlsFields } from "@/registry/native/ui/controls-fields"
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/registry/native/ui/sheet"
import { Text, TextStyle } from "@/registry/native/ui/text"

// MARK: Colours

const ColorNamesContext = React.createContext<Record<string, string>>({})

/** The canvas's colours as dots, the ones its menus offer. */
function CanvasColorField() {
  const names = React.use(ColorNamesContext)
  const feedback = useFeedback()
  const { value, choose, isDisabled, isReadOnly, label } = useControl<string>({
    name: "$color",
  })
  const isOff = isDisabled || isReadOnly
  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={typeof label === "string" ? label : undefined}
      className="cn-canvas-inspector-colors flex-row flex-wrap"
    >
      {CANVAS_COLORS.map((color) => (
        <Pressable
          key={color}
          accessibilityRole="radio"
          accessibilityLabel={names[color]}
          accessibilityState={{ checked: value === color, disabled: isOff }}
          disabled={isOff}
          data-selected={value === color}
          onPress={() => {
            feedback("pick")
            choose(color)
          }}
          className="cn-canvas-inspector-color items-center justify-center"
        >
          <CanvasSwatch color={color} />
        </Pressable>
      ))}
    </View>
  )
}

const renderColor = () => <CanvasColorField />

// MARK: The rows

function CanvasInspectorRows({
  controller,
  inspection,
  words,
  isReadOnly,
}: {
  controller: CanvasController
  inspection: CanvasInspection
  words: CanvasInspectorLabels
  isReadOnly: boolean
}) {
  const { api, labels } = controller
  // Counts finished edits, so two scrubs of one row undo one by one.
  const edit = React.useRef(0)
  const { fields, values, first } = inspection
  if (fields.length === 0)
    return <Text className="cn-canvas-inspector-note">{words.nothing}</Text>
  return (
    // A row a kind draws itself reads the canvas, wherever the panel is.
    <CanvasContext value={controller.store}>
      <ColorNamesContext value={labels.colors}>
        <Controls
          values={values}
          // Nothing here is a default to go back to: undo does that.
          defaultValues={values}
          mixedValues={first}
          readOnly={isReadOnly}
          onValuesChange={(next, { name }) =>
            applyInspection(
              api,
              inspection,
              { name, values: next },
              edit.current
            )
          }
          onValuesCommitted={() => {
            edit.current += 1
          }}
        >
          <ControlsFields fields={fields} />
        </Controls>
      </ColorNamesContext>
    </CanvasContext>
  )
}

/** Why it can't be changed, what's wrong with it, its rows, then the app's. */
function CanvasInspectorSelection({
  controller,
  inspection,
  words,
  children,
}: {
  controller: CanvasController
  inspection: CanvasInspection
  words: CanvasInspectorLabels
  children: InspectorRowsProps["children"]
}) {
  const { api, mode, viewReason, isEditable } = controller
  const { nodeIds, issue, key } = inspection
  const node = nodeIds.length === 1 ? api.getNode(nodeIds[0] ?? "") : undefined
  return (
    <>
      {mode !== "edit" && viewReason && (
        <Text className="cn-canvas-inspector-note">{viewReason}</Text>
      )}
      {issue && (
        <Text
          accessibilityLiveRegion="polite"
          className="cn-canvas-inspector-issue"
        >
          {issue}
        </Text>
      )}
      <CanvasInspectorRows
        key={key}
        controller={controller}
        inspection={inspection}
        words={words}
        isReadOnly={!isEditable || Boolean(node?.locked)}
      />
      {node && (typeof children === "function" ? children(node) : children)}
    </>
  )
}

// MARK: The panel

type InspectorRowsProps = CanvasPartProps & {
  /** Words of your own, or another language's. */
  labels?: Partial<CanvasInspectorLabels>
  /** Lines show how they look too. On when the canvas has a connector tool. */
  lineStyles?: boolean
  /** Rows of your own under the kind's, for the node selected. */
  children?: React.ReactNode | ((node: CanvasNode) => React.ReactNode)
}

type CanvasInspectorProps = Omit<
  React.ComponentProps<typeof View>,
  "children"
> &
  InspectorRowsProps & {
    /**
     * Beside the canvas, or a sheet over it. `auto` is a panel, and a sheet on
     * phones.
     */
    variant?: "auto" | "panel" | "sheet"
    /** Shown with nothing selected, in place of the hint and the issues. */
    empty?: React.ReactNode
  }

/** What's selected, or null, read again only when something it shows changes. */
function useInspection(
  canvas: CanvasController,
  { labels: ownLabels, lineStyles }: InspectorRowsProps
) {
  const { api, kit, labels, tools } = canvas
  const words = useLabels(CANVAS_INSPECTOR_LABELS, ownLabels)
  const hasLineStyles =
    lineStyles ?? tools.some(({ gesture }) => gesture === "line")
  const sources = useCanvasValue(canvas, getInspectionSources)
  const inspection = React.useMemo(
    () =>
      getInspection(
        { api, kit, labels, selection: canvas.store.get().selection },
        { labels, words, renderColor, hasLineStyles }
      ),
    // `sources` stands for what the selection holds.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [api, canvas.store, kit, labels, words, hasLineStyles, sources]
  )
  return { inspection, words }
}

/**
 * The rows for what's selected and nothing round them, for a panel of your
 * own. It draws nothing while nothing is selected.
 */
function CanvasInspectorFields({
  controller,
  labels,
  lineStyles,
  children,
  className,
  ...props
}: Omit<React.ComponentProps<typeof View>, "children"> & InspectorRowsProps) {
  const canvas = useCanvasContext("CanvasInspectorFields", controller)
  const { api } = canvas
  const { inspection, words } = useInspection(canvas, { labels, lineStyles })
  React.useLayoutEffect(
    () => api.registerInspector({ kind: "panel", open: () => {} }),
    [api]
  )
  if (!inspection) return null
  return (
    <View
      data-slot="canvas-inspector-fields"
      data-kind={inspection.kind}
      className={cn("cn-canvas-inspector-fields", className)}
      {...props}
    >
      <CanvasInspectorSelection
        controller={canvas}
        inspection={inspection}
        words={words}
      >
        {children}
      </CanvasInspectorSelection>
    </View>
  )
}

/**
 * Tells the canvas a panel of your own shows the selection, open or not: a
 * double tap and, on phones, Change in the bar over the selection call `open`.
 */
function useCanvasInspector(controller: CanvasController, open: () => void) {
  const { api } = controller
  const isMobile = useIsMobile()
  const latest = React.useRef(open)
  React.useLayoutEffect(() => {
    latest.current = open
  })
  React.useLayoutEffect(
    () =>
      api.registerInspector({
        kind: isMobile ? "sheet" : "panel",
        open: () => latest.current(),
      }),
    [api, isMobile]
  )
}

function CanvasInspector({
  controller,
  labels,
  variant = "auto",
  lineStyles,
  empty,
  children,
  className,
  ...props
}: CanvasInspectorProps) {
  const canvas = useCanvasContext("CanvasInspector", controller)
  const { api, mode, viewReason, isLoading } = canvas
  const isMobile = useIsMobile()
  const isSheet = variant === "sheet" || (variant === "auto" && isMobile)
  const [isOpen, setOpen] = React.useState(false)
  const { inspection, words } = useInspection(canvas, { labels, lineStyles })

  React.useLayoutEffect(() => {
    const port: CanvasInspectorPort = isSheet
      ? { kind: "sheet", open: () => setOpen(true) }
      : { kind: "panel", open: () => {} }
    return api.registerInspector(port)
  }, [api, isSheet])

  const body = inspection ? (
    <CanvasInspectorSelection
      controller={canvas}
      inspection={inspection}
      words={words}
    >
      {children}
    </CanvasInspectorSelection>
  ) : (
    (empty ?? (
      <>
        <Text className="cn-canvas-inspector-note">
          {mode === "edit" ? words.empty : (viewReason ?? words.emptyView)}
        </Text>
        <CanvasFlatContext value>
          <CanvasIssues controller={canvas} />
        </CanvasFlatContext>
      </>
    ))
  )
  const title = inspection?.title ?? words.inspector

  if (isSheet)
    return (
      <CanvasInspectorSheet
        controller={canvas}
        inspection={inspection}
        isOpen={isOpen}
        onOpenChange={setOpen}
        title={title}
      >
        {body}
      </CanvasInspectorSheet>
    )
  return (
    <View
      data-slot="canvas-inspector"
      data-kind={inspection?.kind}
      accessibilityLabel={words.inspector}
      aria-busy={isLoading || undefined}
      className={cn("cn-canvas-inspector", className)}
      {...props}
    >
      <View className="cn-canvas-inspector-header shrink-0 flex-row items-center">
        {inspection?.icon && (
          <TextStyle className="cn-canvas-inspector-icon">
            {inspection.icon}
          </TextStyle>
        )}
        <Text
          role="heading"
          numberOfLines={1}
          className="cn-canvas-inspector-title min-w-0 shrink"
        >
          {title}
        </Text>
        {inspection?.description && (
          <Text
            numberOfLines={1}
            className="cn-canvas-inspector-kind ms-auto shrink-0"
          >
            {inspection.description}
          </Text>
        )}
      </View>
      <ScrollView
        alwaysBounceVertical={false}
        keyboardShouldPersistTaps="handled"
        // As tall as its rows, so an inspector over the canvas hugs them.
        className="min-h-0 shrink grow-0"
      >
        <View className="cn-canvas-inspector-body">{body}</View>
      </ScrollView>
    </View>
  )
}

/** How much of the window the sheet takes, the canvas in reach above it. */
const SHEET_SHARE = 0.5

/** The bar over the selection would lie on what the sheet is about. */
const IN_PLACE_OF_BAR = { covers: "selection" } as const

/**
 * Half the screen, with the canvas still in reach above: another tap there
 * shows that node's rows, and a tap on nothing closes it.
 */
function CanvasInspectorSheet({
  controller: { api },
  inspection,
  isOpen,
  onOpenChange,
  title,
  children,
}: {
  controller: CanvasController
  inspection: CanvasInspection | null
  isOpen: boolean
  onOpenChange: (open: boolean) => void
  title: string
  children: React.ReactNode
}) {
  const { height: windowHeight } = useWindowDimensions()
  const height = Math.round(windowHeight * SHEET_SHARE)
  const isShown = isOpen && inspection !== null
  // With nothing left to change it's closed, for the button that opens it too.
  const isSpent = isOpen && inspection === null
  React.useEffect(() => {
    if (isSpent) onOpenChange(false)
  }, [isSpent, onOpenChange])

  // The view treats the sheet as a panel, so what's being changed shows over it.
  const nodeId = inspection?.nodeIds[0]
  React.useEffect(() => {
    if (!isShown) return
    const stop = api.registerPanel(() => {
      const frame = api.getFrame() as React.ComponentRef<typeof View> | null
      let box: { x: number; y: number; width: number } | null = null
      frame?.measure((_x, _y, width, _height, x, y) => {
        box = { x, y, width }
      })
      return box && getSheetBox(box, windowHeight, height)
    }, IN_PLACE_OF_BAR)
    if (nodeId) api.revealNode(nodeId)
    return stop
  }, [api, height, isShown, nodeId, windowHeight])

  return (
    <Sheet
      modal={false}
      disablePointerDismissal={false}
      open={isShown}
      onOpenChange={onOpenChange}
    >
      <SheetContent
        side="bottom"
        overlayMode="none"
        data-slot="canvas-inspector"
        className="cn-canvas-inspector-sheet"
        style={{ height }}
      >
        <SheetHeader>
          <SheetTitle numberOfLines={1} className="cn-canvas-sheet-title">
            {title}
          </SheetTitle>
        </SheetHeader>
        <SheetSurfaceScrollView className="min-h-0 flex-1">
          <View className="cn-canvas-inspector-body">{children}</View>
        </SheetSurfaceScrollView>
      </SheetContent>
    </Sheet>
  )
}

/** The part of the canvas the sheet covers, counted from the frame's corner. */
function getSheetBox(
  frame: { x: number; y: number; width: number },
  windowHeight: number,
  height: number
) {
  return {
    position: "bottom-center" as const,
    rect: {
      x: 0,
      y: windowHeight - height - frame.y,
      width: frame.width,
      height,
    },
  }
}

export {
  CanvasInspector,
  CanvasInspectorFields,
  useCanvasInspector,
  type CanvasInspectorLabels,
  type CanvasInspectorProps,
}
