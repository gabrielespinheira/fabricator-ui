"use client"

// What's selected on a Canvas, as rows to change it: a node's fields from its
// kind, the ones several share, a part's own or a line's look. Beside the
// canvas it's a panel; on a phone it opens over it as a sheet, from Change in
// the bar over the selection.
//
// The rows and what a change does are in lib/canvas-inspector-model.ts, shared
// with React Native.
import * as React from "react"
import { cn } from "cn"

import { useCanvasValue } from "@/registry/bases/__base__/hooks/use-canvas"
import { useIsMobile } from "@/registry/bases/__base__/hooks/use-mobile"
import {
  type CanvasController,
  type CanvasInspectorPort,
} from "@/registry/bases/__base__/lib/canvas-controller"
import {
  applyInspection,
  CANVAS_INSPECTOR_LABELS,
  type CanvasInspection,
  type CanvasInspectorLabels,
  getInspection,
  getInspectionSources,
} from "@/registry/bases/__base__/lib/canvas-inspector-model"
import { CANVAS_COLORS } from "@/registry/bases/__base__/lib/canvas-labels"
import { type CanvasNode } from "@/registry/bases/__base__/lib/canvas-model"
import { useLabels } from "@/registry/bases/__base__/lib/locale"
import {
  CanvasContext,
  useCanvasContext,
} from "@/registry/bases/__base__/ui/canvas-context"
import { CanvasSwatch } from "@/registry/bases/__base__/ui/canvas-icons"
import {
  CanvasIssues,
  type CanvasPartProps,
} from "@/registry/bases/__base__/ui/canvas-panels"
import { Controls, useControl } from "@/registry/bases/__base__/ui/controls"
import { ControlsFields } from "@/registry/bases/__base__/ui/controls-fields"
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/registry/bases/__base__/ui/sheet"
import {
  ToggleGroup,
  ToggleGroupItem,
} from "@/registry/bases/__base__/ui/toggle-group"

// MARK: Colours

const ColorNamesContext = React.createContext<Record<string, string>>({})

/** The canvas's colours as dots, the ones its menus offer. */
function CanvasColorField() {
  const names = React.use(ColorNamesContext)
  const { value, choose, isDisabled, isReadOnly, labelProps } =
    useControl<string>({ name: "$color" })
  return (
    <ToggleGroup
      {...labelProps}
      disabled={isDisabled || isReadOnly}
      value={typeof value === "string" ? [value] : []}
      onValueChange={([next]: string[]) => choose(next ?? "none")}
      className="cn-canvas-inspector-colors flex-wrap"
    >
      {CANVAS_COLORS.map((color) => (
        <ToggleGroupItem
          key={color}
          value={color}
          aria-label={names[color]}
          className="cn-canvas-inspector-color"
        >
          <CanvasSwatch color={color} />
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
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
    return <p className="cn-canvas-inspector-note">{words.nothing}</p>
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
        <p className="cn-canvas-inspector-note">{viewReason}</p>
      )}
      {issue && (
        <p role="status" className="cn-canvas-inspector-issue">
          {issue}
        </p>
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

type CanvasInspectorProps = Omit<React.ComponentProps<"section">, "children"> &
  InspectorRowsProps & {
    /**
     * Beside the canvas, or a sheet over it. `auto` is a panel, and a sheet on
     * phones.
     */
    variant?: "auto" | "panel" | "sheet"
    /** Shown with nothing selected, in place of the hint and the issues. */
    empty?: React.ReactNode
  }

const FIRST_FIELD =
  "input:not([disabled]), textarea:not([disabled]), button:not([disabled]), [role=slider]"

function focusFirstField(element: HTMLElement | null) {
  requestAnimationFrame(() =>
    element
      ?.querySelector<HTMLElement>(FIRST_FIELD)
      ?.focus({ preventScroll: false })
  )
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
}: Omit<React.ComponentProps<"div">, "children"> & InspectorRowsProps) {
  const canvas = useCanvasContext("CanvasInspectorFields", controller)
  const { api } = canvas
  const element = React.useRef<HTMLDivElement>(null)
  const { inspection, words } = useInspection(canvas, { labels, lineStyles })
  React.useLayoutEffect(
    () =>
      api.registerInspector({
        kind: "panel",
        open: () => focusFirstField(element.current),
      }),
    [api]
  )
  if (!inspection) return null
  return (
    <div
      ref={element}
      data-slot="canvas-inspector-fields"
      data-kind={inspection.kind}
      className={cn("cn-canvas-inspector-fields flex flex-col", className)}
      {...props}
    >
      <CanvasInspectorSelection
        controller={canvas}
        inspection={inspection}
        words={words}
      >
        {children}
      </CanvasInspectorSelection>
    </div>
  )
}

/**
 * Tells the canvas a panel of your own shows the selection, open or not:
 * Enter, a double click and, on phones, Change in the bar over the selection
 * call `open`.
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
  onKeyDown,
  ...props
}: CanvasInspectorProps) {
  const canvas = useCanvasContext("CanvasInspector", controller)
  const { api, mode, viewReason, isLoading } = canvas
  const isMobile = useIsMobile()
  const isSheet = variant === "sheet" || (variant === "auto" && isMobile)
  const [isOpen, setOpen] = React.useState(false)
  const element = React.useRef<HTMLElement>(null)
  const { inspection, words } = useInspection(canvas, { labels, lineStyles })

  React.useLayoutEffect(() => {
    const port: CanvasInspectorPort = isSheet
      ? { kind: "sheet", open: () => setOpen(true) }
      : { kind: "panel", open: () => focusFirstField(element.current) }
    return api.registerInspector(port)
  }, [api, isSheet])

  const goBack = (event: React.KeyboardEvent<HTMLElement>) => {
    onKeyDown?.(event)
    if (event.key !== "Escape" || event.defaultPrevented || isSheet) return
    event.preventDefault()
    const [id] = inspection?.nodeIds ?? []
    if (id) api.focusNode(id)
    else api.focus()
  }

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
        <p className="cn-canvas-inspector-note">
          {mode === "edit" ? words.empty : (viewReason ?? words.emptyView)}
        </p>
        <CanvasIssues controller={canvas} />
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
    <section
      ref={element}
      data-slot="canvas-inspector"
      data-kind={inspection?.kind}
      aria-label={words.inspector}
      aria-busy={isLoading || undefined}
      onKeyDown={goBack}
      className={cn("cn-canvas-inspector flex min-h-0 flex-col", className)}
      {...props}
    >
      <header className="cn-canvas-inspector-header flex shrink-0 items-center">
        {inspection?.icon && (
          <span
            aria-hidden
            className="cn-canvas-inspector-icon flex shrink-0 items-center"
          >
            {inspection.icon}
          </span>
        )}
        <h2 className="cn-canvas-inspector-title min-w-0 truncate">{title}</h2>
        {inspection?.description && (
          <span className="cn-canvas-inspector-kind ms-auto min-w-0 shrink-0 truncate">
            {inspection.description}
          </span>
        )}
      </header>
      <div className="cn-canvas-inspector-body flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain">
        {body}
      </div>
    </section>
  )
}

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
  const sheet = React.useRef<HTMLDivElement>(null)
  const isShown = isOpen && inspection !== null
  if (isOpen && !inspection) onOpenChange(false)

  // The view treats the sheet as a panel, so what's being changed shows over it.
  const nodeId = inspection?.nodeIds[0]
  React.useEffect(() => {
    if (!isShown) return
    const stop = api.registerPanel(() => {
      const box = sheet.current?.getBoundingClientRect()
      if (!box) return null
      const { x, y, zoom } = api.getViewport()
      const frame = api.canvasToScreen({ x: -x / zoom, y: -y / zoom })
      return {
        position: "bottom-center",
        rect: {
          x: box.left - frame.x,
          // Its height, not where it is while it slides in.
          y: window.innerHeight - box.height - frame.y,
          width: box.width,
          height: box.height,
        },
      }
    }, IN_PLACE_OF_BAR)
    if (nodeId) api.revealNode(nodeId)
    return stop
  }, [api, isShown, nodeId])

  return (
    <Sheet
      modal={false}
      disablePointerDismissal
      open={isShown}
      onOpenChange={(next) => {
        onOpenChange(next)
        if (!next && nodeId) api.focusNode(nodeId)
      }}
    >
      <SheetContent
        ref={sheet}
        side="bottom"
        data-slot="canvas-inspector"
        // Opening the keyboard over the canvas isn't what a tap on Change asks.
        initialFocus={false}
        finalFocus={false}
        className="cn-canvas-inspector-sheet"
      >
        <SheetHeader>
          <SheetTitle className="cn-canvas-sheet-title">{title}</SheetTitle>
        </SheetHeader>
        <div className="cn-canvas-inspector-body flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain">
          {children}
        </div>
      </SheetContent>
    </Sheet>
  )
}

export {
  CanvasInspector,
  CanvasInspectorFields,
  useCanvasInspector,
  type CanvasInspectorLabels,
  type CanvasInspectorProps,
}
