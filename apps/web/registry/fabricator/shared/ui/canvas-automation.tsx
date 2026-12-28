"use client"

// The automation kit for the web: the card every step draws, with its
// branches, what it takes from beside the flow and what its last run
// returned, and the kit's icons. The steps, their ports and what a run does
// to the graph are in lib/canvas-automation-model.ts, shared with React
// Native.
import * as React from "react"
import { cn } from "cn"

import {
  applyRunEvents,
  type AutomationKitOptions,
  type AutomationLabels,
  type AutomationStep,
  type CanvasFlowDirection,
  type CanvasRunEvent,
  type CanvasStep,
  type CanvasStepBranch,
  type CanvasStepPort,
  commitRunEvents,
  createAutomationKit as createKit,
  defineCanvasStep,
  formatRunDuration,
  getStepLayout,
} from "@/registry/bases/__base__/lib/canvas-automation-model"
import { type CanvasSide } from "@/registry/bases/__base__/lib/canvas-geometry"
import {
  type CanvasKit,
  getKindDescription,
  getKindPorts,
} from "@/registry/bases/__base__/lib/canvas-kit-model"
import { getPortKey } from "@/registry/bases/__base__/lib/canvas-model"
import {
  CanvasHandle,
  type CanvasHandleProps,
  CanvasNode,
  CanvasNodeContent,
  CanvasNodeDescription,
  CanvasNodeFooter,
  CanvasNodeHeader,
  CanvasNodeIcon,
  type CanvasNodeProps,
  CanvasNodeStatus,
  CanvasNodeTitle,
  useCanvas,
  useCanvasNode,
} from "@/registry/bases/__base__/ui/canvas"
import { IconPlaceholder } from "@/app/(create)/components/icon-placeholder"

// MARK: Icons

const ICONS: Record<AutomationStep, React.ReactNode> = {
  webhook: (
    <IconPlaceholder
      lucide="WebhookIcon"
      tabler="IconWebhook"
      hugeicons="WebhookIcon"
      phosphor="WebhooksLogoIcon"
      remixicon="RiWebhookLine"
      aria-hidden
    />
  ),
  schedule: (
    <IconPlaceholder
      lucide="CalendarClockIcon"
      tabler="IconCalendarTime"
      hugeicons="Calendar03Icon"
      phosphor="CalendarDotsIcon"
      remixicon="RiCalendarScheduleLine"
      aria-hidden
    />
  ),
  agent: (
    <IconPlaceholder
      lucide="BotIcon"
      tabler="IconRobot"
      hugeicons="BotIcon"
      phosphor="RobotIcon"
      remixicon="RiRobot2Line"
      aria-hidden
    />
  ),
  branch: (
    <IconPlaceholder
      lucide="SplitIcon"
      tabler="IconArrowsSplit2"
      hugeicons="GitForkIcon"
      phosphor="ArrowsSplitIcon"
      remixicon="RiGitForkLine"
      aria-hidden
    />
  ),
  wait: (
    <IconPlaceholder
      lucide="ClockIcon"
      tabler="IconClock"
      hugeicons="Clock01Icon"
      phosphor="ClockIcon"
      remixicon="RiTimeLine"
      aria-hidden
    />
  ),
  approval: (
    <IconPlaceholder
      lucide="StampIcon"
      tabler="IconRubberStamp"
      hugeicons="StampIcon"
      phosphor="StampIcon"
      remixicon="RiShieldCheckLine"
      aria-hidden
    />
  ),
  request: (
    <IconPlaceholder
      lucide="CodeIcon"
      tabler="IconCode"
      hugeicons="CodeIcon"
      phosphor="CodeIcon"
      remixicon="RiCodeLine"
      aria-hidden
    />
  ),
  email: (
    <IconPlaceholder
      lucide="MailIcon"
      tabler="IconMail"
      hugeicons="Mail01Icon"
      phosphor="EnvelopeIcon"
      remixicon="RiMailLine"
      aria-hidden
    />
  ),
}

// MARK: Named ports

type CanvasBranchesContext = {
  side: CanvasSide
  kind: CanvasHandleProps["kind"]
}

const BranchesContext = React.createContext<CanvasBranchesContext>({
  side: "right",
  kind: "source",
})

/**
 * Named ports along a side of a node, each with a line of its own: a row a
 * branch down the side of a card that reads left to right, a column a branch
 * along the bottom of one that reads down.
 */
function CanvasNodeBranches({
  side = "right",
  kind = "source",
  className,
  ...props
}: React.ComponentProps<"ul"> & {
  /** The side of the node the lines leave from. */
  side?: CanvasSide
  /** `target` when lines come in, as an agent's model and tools do. */
  kind?: CanvasHandleProps["kind"]
}) {
  const context = React.useMemo(() => ({ side, kind }), [side, kind])
  return (
    <BranchesContext value={context}>
      <ul
        data-slot="canvas-node-branches"
        data-kind={kind}
        data-orientation={
          side === "left" || side === "right" ? "vertical" : "horizontal"
        }
        className={cn(
          "cn-canvas-node-branches group/canvas-node-branches flex data-[orientation=vertical]:flex-col",
          className
        )}
        {...props}
      />
    </BranchesContext>
  )
}

/** One way out, named. A run that takes it says so. */
function CanvasNodeBranch({
  id,
  label,
  children,
  accepts,
  produces,
  max,
  className,
  ...props
}: Omit<React.ComponentProps<"li">, "id"> &
  Pick<CanvasHandleProps, "accepts" | "produces" | "max"> & {
    /** The port's own id, which lines name. */
    id: string
    label: string
  }) {
  const { side, kind } = React.use(BranchesContext)
  const { connectedPorts } = useCanvasNode()
  return (
    <li
      data-slot="canvas-node-branch"
      data-side={side}
      data-connected={connectedPorts.has(getPortKey(kind, id)) || undefined}
      className={cn(
        "cn-canvas-node-branch relative flex min-w-0 items-center data-[side=bottom]:flex-1 data-[side=bottom]:justify-center data-[side=right]:justify-end data-[side=top]:flex-1 data-[side=top]:justify-center",
        className
      )}
      {...props}
    >
      {children ?? (
        // Side by side they get a share of the card, however long the name.
        <span title={label} className="truncate">
          {label}
        </span>
      )}
      <CanvasHandle
        id={id}
        kind={kind}
        side={side}
        label={label}
        accepts={accepts}
        produces={produces}
        max={max}
        showLabel={false}
      />
    </li>
  )
}

// MARK: What a run returned

/**
 * What the last run got out of this node and how long it took, in the
 * footer's place so a run never changes the card's height. Draws its children
 * until there is something to show.
 */
function CanvasNodeOutput({
  className,
  children,
  ...props
}: React.ComponentProps<"div">) {
  const { result, status, invalid } = useCanvasNode()
  const { output, durationMs } = result ?? {}
  const hasRun = output !== undefined || durationMs !== undefined
  return (
    <CanvasNodeFooter
      data-output={hasRun || undefined}
      data-status={hasRun ? status : undefined}
      className={cn("cn-canvas-node-output", className)}
      {...props}
    >
      {hasRun ? (
        <>
          {output !== undefined && (
            <span title={output} className="min-w-0 truncate">
              {output}
            </span>
          )}
          {durationMs !== undefined && (
            <span className="cn-canvas-node-duration ms-auto shrink-0 tabular-nums">
              {formatRunDuration(durationMs)}
            </span>
          )}
        </>
      ) : invalid ? undefined : (
        children
      )}
    </CanvasNodeFooter>
  )
}

// MARK: The cards

function readText(value: unknown) {
  return typeof value === "string" ? value : ""
}

/** The ports of a node, as a card draws them. */
function useStepLayout(type: string, data: CanvasNodeProps["data"]) {
  const { api } = useCanvas()
  const definition = api.getKind(type)
  const layout = React.useMemo(
    () => getStepLayout(getKindPorts(definition, data)),
    [definition, data]
  )
  return { definition, ...layout }
}

/**
 * A step of an automation: its icon, name and state, a line about it, its
 * branches, what it takes from beside the flow, and what its last run
 * returned. It draws the ports its kind has, so a kind of your own needs no
 * card of its own. Children come after the words.
 */
function CanvasStepNode({
  type,
  data,
  children,
}: CanvasNodeProps & { children?: React.ReactNode }) {
  const node = useCanvasNode()
  const { definition, direction, ends, branches, uses } = useStepLayout(
    type,
    data
  )
  const description = getKindDescription(definition, data)
  const isAcross = direction === "right"
  return (
    <CanvasNode className="cn-canvas-step">
      <CanvasNodeHeader>
        {definition?.icon && <CanvasNodeIcon>{definition.icon}</CanvasNodeIcon>}
        <CanvasNodeTitle>{node.name}</CanvasNodeTitle>
        <CanvasNodeStatus />
      </CanvasNodeHeader>
      {(description || children) && (
        <CanvasNodeContent>
          {description && (
            <CanvasNodeDescription>{description}</CanvasNodeDescription>
          )}
          {children}
        </CanvasNodeContent>
      )}
      {/* The first way in and out by the order of the page is where a line
          that names no port goes. */}
      {ends.map((port) => (
        <CanvasHandle key={port.kind} {...port} />
      ))}
      {isAcross && branches.length > 0 && (
        <CanvasNodeBranches side="right">
          {branches.map(({ id = "", label = "", produces, max }) => (
            <CanvasNodeBranch key={id} {...{ id, label, produces, max }} />
          ))}
        </CanvasNodeBranches>
      )}
      <CanvasNodeOutput>
        <span className="truncate">
          {readText(data.app) || definition?.label}
        </span>
      </CanvasNodeOutput>
      {uses.length > 0 && (
        <CanvasNodeBranches kind="target" side={isAcross ? "bottom" : "right"}>
          {uses.map(({ id = "", label = "", accepts, max }) => (
            <CanvasNodeBranch key={id} {...{ id, label, accepts, max }} />
          ))}
        </CanvasNodeBranches>
      )}
      {!isAcross && branches.length > 0 && (
        <CanvasNodeBranches side="bottom">
          {branches.map(({ id = "", label = "", produces, max }) => (
            <CanvasNodeBranch key={id} {...{ id, label, produces, max }} />
          ))}
        </CanvasNodeBranches>
      )}
    </CanvasNode>
  )
}

/** Something a step uses, such as a model or a tool, as a small pill. */
function CanvasResourceNode({ type, data }: CanvasNodeProps) {
  const node = useCanvasNode()
  const { definition, ends } = useStepLayout(type, data)
  return (
    <CanvasNode className="cn-canvas-resource">
      <CanvasNodeHeader>
        {definition?.icon && <CanvasNodeIcon>{definition.icon}</CanvasNodeIcon>}
        <CanvasNodeTitle>{node.name}</CanvasNodeTitle>
        <CanvasNodeStatus />
      </CanvasNodeHeader>
      {ends.map((port) => (
        <CanvasHandle key={port.kind} {...port} />
      ))}
    </CanvasNode>
  )
}

// MARK: The kit

/**
 * The automation kit with steps of your own, the ones you name left out, or
 * flows that run down: `createAutomationKit({ steps: [refund] })`.
 */
function createAutomationKit(options?: AutomationKitOptions): CanvasKit {
  return createKit(
    {
      components: { step: CanvasStepNode, resource: CanvasResourceNode },
      icons: ICONS,
    },
    options
  )
}

/** Steps, branches and runs: `<Canvas kits={[automationKit]} />`. */
const automationKit = createAutomationKit()

export {
  applyRunEvents,
  automationKit,
  CanvasNodeBranch,
  CanvasNodeBranches,
  CanvasNodeOutput,
  CanvasResourceNode,
  CanvasStepNode,
  commitRunEvents,
  createAutomationKit,
  defineCanvasStep,
  formatRunDuration,
  type AutomationKitOptions,
  type AutomationLabels,
  type AutomationStep,
  type CanvasFlowDirection,
  type CanvasRunEvent,
  type CanvasStep,
  type CanvasStepBranch,
  type CanvasStepPort,
}
