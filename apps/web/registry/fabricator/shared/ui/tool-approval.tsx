"use client"

// Tool Approval: an agent asks before it runs a tool. A small card asks the
// question, shows what would run, and answers with one press: Allow once,
// with the ways to always allow in its menu, or Deny, which can ask why. A
// risky tool holds to allow instead. Once decided, or expired, it is one line
// of the transcript. In the composer's place it takes focus and answers to ↵,
// ⌘↵ and Esc.
import * as React from "react"
import { cn } from "cn"

import {
  getToolApprovalSentence,
  getToolApprovalShortcut,
  type ToolApprovalDecision,
} from "@/registry/bases/__base__/lib/tool-approval-model"
import { useControllable } from "@/registry/bases/__base__/ui/agent-status"
import { Button, buttonVariants } from "@/registry/bases/__base__/ui/button"
import { HoldButton } from "@/registry/bases/__base__/ui/hold-button"
import { Kbd } from "@/registry/bases/__base__/ui/kbd"
import {
  SyntaxHighlight,
  SyntaxHighlightContent,
} from "@/registry/bases/__base__/ui/syntax-highlight"
import {
  type ToolApprovalScope,
  ToolApprovalScopeMenu,
} from "@/registry/bases/__base__/ui/tool-approval-menu"
import { IconPlaceholder } from "@/app/(create)/components/icon-placeholder"

type ToolApprovalStatus =
  "pending" | "approving" | "approved" | "denied" | "expired" | "error"

// Input brings the number field with it, so only an approval that asks for a
// reason loads it, while it waits for an answer.
const loadInput = () => import("@/registry/bases/__base__/ui/input")

const LazyInput = React.lazy(async () => ({
  default: (await loadInput()).Input,
}))

/** The field takes focus as it appears, which can be after Input loads. */
function focusReason(node: HTMLInputElement | null) {
  node?.focus()
}

const DEFAULT_SCOPES: readonly ToolApprovalScope[] = [
  { id: "chat", label: "In this chat" },
  { id: "project", label: "In this project" },
]

const CLOSED_LABELS = {
  expired: "You didn't answer, so the agent moved on",
  error: "Your answer didn't go through",
}

type ToolApprovalProps = Omit<React.ComponentProps<"div">, "title"> & {
  status: ToolApprovalStatus
  /** The question. It names the tool by default: "Allow web.fetch?" */
  title?: React.ReactNode
  /** The tool's own name, in monospace: in the question, or the line after it. */
  tool: string
  /** A risky tool holds to allow and can't be always allowed. */
  risk?: "default" | "high"
  /** `composer` takes focus and answers to ↵, ⌘↵ and Esc. */
  placement?: "inline" | "composer"
  /** Where Always allow can apply. Hidden when empty. */
  scopes?: readonly ToolApprovalScope[]
  /** How it was decided, for its line once answered. */
  decision?: ToolApprovalDecision
  /**
   * The reason given with the answer, quoted on its line: what a denial told
   * the agent to do instead.
   */
  reason?: string
  /** Deny opens a field for an optional reason, which `onDeny` receives. */
  askReason?: boolean
  /** This request's place in a queue: "2 of 3". */
  index?: number
  total?: number
  /**
   * The words beside the question: "Can't be undone" for `risk="high"`, none
   * otherwise.
   */
  riskLabel?: string
  /** The held button's words for `risk="high"`: "Hold to delete". */
  holdLabel?: string
  /** The first button's words: "Go ahead" for a plan. "Allow once" by default. */
  approveLabel?: string
  /**
   * Whether ⌘↵ and Esc answer while focus is in the card. In the composer's
   * place by default.
   */
  shortcuts?: boolean
  onApprove?: () => void
  onAlwaysAllow?: (scope: string) => void
  /** With `askReason`, called with the reason typed, if any. */
  onDeny?: (reason?: string) => void
  /** Shows "Allow all" on a queue. */
  onApproveAll?: () => void
  /** That button's words, when it covers only some: "Allow 2 safe". */
  approveAllLabel?: React.ReactNode
  /** Shows "Ask again" once expired or failed. */
  onRetry?: () => void
  /** Shows Undo on an always-allowed line. */
  onUndo?: () => void
}

function ToolApproval({
  status,
  title,
  tool,
  risk = "default",
  placement = "inline",
  scopes = DEFAULT_SCOPES,
  decision,
  reason,
  askReason = false,
  index,
  total,
  riskLabel = risk === "high" ? "Can't be undone" : undefined,
  holdLabel = "Hold to allow",
  approveLabel = "Allow once",
  shortcuts = placement === "composer",
  onApprove,
  onAlwaysAllow,
  onDeny,
  onApproveAll,
  approveAllLabel,
  onRetry,
  onUndo,
  className,
  children,
  onKeyDown,
  ...props
}: ToolApprovalProps) {
  const allowRef = React.useRef<HTMLButtonElement>(null)
  const denyRef = React.useRef<HTMLButtonElement>(null)
  const [isAskingReason, setIsAskingReason] = React.useState(false)
  const [draft, setDraft] = React.useState("")
  const titleId = React.useId()
  const isComposer = placement === "composer"
  const isBusy = status === "approving"
  const isHighRisk = risk === "high"
  const [defaultScope] = scopes
  const canAlwaysAllow =
    !isHighRisk && defaultScope !== undefined && onAlwaysAllow !== undefined

  // In the composer's place the reply waits on this, so it takes focus.
  React.useEffect(() => {
    if (!isComposer || status !== "pending") return
    allowRef.current?.focus()
  }, [isComposer, status])

  const canAskReason = askReason && onDeny !== undefined && status === "pending"
  React.useEffect(() => {
    if (canAskReason) void loadInput()
  }, [canAskReason])

  // The field replaces the buttons and takes focus; closing it hands focus
  // back to Deny.
  const wasAskingReason = React.useRef(false)
  React.useEffect(() => {
    if (!isAskingReason && wasAskingReason.current) denyRef.current?.focus()
    wasAskingReason.current = isAskingReason
  }, [isAskingReason])
  const openReason = () => setIsAskingReason(true)
  const closeReason = () => setIsAskingReason(false)
  const denyWithReason = () => onDeny?.(draft.trim() || undefined)

  const isClosed = status === "expired" || status === "error"
  if (isClosed || status === "approved" || status === "denied") {
    return (
      <div
        data-slot="tool-approval"
        data-status={status}
        className={cn(
          "cn-agent-line cn-tool-approval-decided flex min-w-0 flex-wrap items-center",
          className
        )}
        {...props}
      >
        <span className="cn-agent-line-text cn-tool-approval-decided-label">
          {isClosed ? (
            CLOSED_LABELS[status]
          ) : (
            <ToolApprovalSentence
              sentence={getToolApprovalSentence(status, decision, scopes)}
              tool={tool}
            />
          )}
        </span>
        {reason ? (
          <span
            data-slot="tool-approval-reason"
            className="cn-tool-approval-reason"
          >
            “{reason}”
          </span>
        ) : null}
        {isClosed && onRetry ? (
          <button
            type="button"
            className="cn-tool-approval-link"
            onClick={onRetry}
          >
            Ask again
          </button>
        ) : null}
        {onUndo && decision?.kind === "always" ? (
          <button
            type="button"
            className="cn-tool-approval-link"
            onClick={onUndo}
          >
            Undo
          </button>
        ) : null}
      </div>
    )
  }

  const isQueued = total !== undefined && index !== undefined && total > 1
  const aside = [
    isQueued ? `${index} of ${total}` : undefined,
    riskLabel,
  ].filter(Boolean)

  return (
    <div
      role="group"
      aria-labelledby={titleId}
      data-slot="tool-approval"
      data-status={status}
      data-risk={risk}
      data-placement={placement}
      className={cn("cn-tool-approval flex flex-col", className)}
      onKeyDown={(event) => {
        onKeyDown?.(event)
        if (event.defaultPrevented || !shortcuts || status !== "pending") {
          return
        }
        const shortcut = getToolApprovalShortcut(event, {
          canAlwaysAllow,
          canDeny: onDeny !== undefined,
        })
        if (!shortcut) return
        event.preventDefault()
        // Esc answers here; it doesn't stop the reply or close a popup too.
        event.stopPropagation()
        if (shortcut === "deny") onDeny?.()
        else if (defaultScope) onAlwaysAllow?.(defaultScope.id)
      }}
      {...props}
    >
      <div
        data-slot="tool-approval-header"
        className="cn-tool-approval-header flex items-baseline"
      >
        <span
          id={titleId}
          className="cn-tool-approval-title min-w-0 flex-1 text-pretty"
        >
          {title ?? (
            <>
              Allow <code>{tool}</code>?
            </>
          )}
        </span>
        {aside.length > 0 ? (
          <span className="cn-tool-approval-aside shrink-0 tabular-nums">
            {aside.join(" · ")}
          </span>
        ) : null}
      </div>
      {children ? (
        <div
          data-slot="tool-approval-body"
          className="cn-tool-approval-body flex min-w-0 flex-col"
        >
          {children}
        </div>
      ) : title !== undefined ? (
        // Nothing says what would run, so the tool's name does.
        <code className="cn-tool-approval-tool">{tool}</code>
      ) : null}
      <div
        data-slot="tool-approval-actions"
        className="cn-tool-approval-actions flex flex-wrap items-center"
      >
        {isAskingReason && !isBusy ? (
          <>
            <React.Suspense
              fallback={
                <span
                  aria-hidden
                  className="cn-tool-approval-reason-input h-(--density-36) min-w-0 rounded-(--radius-control) ring-1 ring-border ring-inset"
                />
              }
            >
              <LazyInput
                ref={focusReason}
                data-slot="tool-approval-reason-input"
                aria-label="Reason for denying"
                placeholder="Tell the agent what to do instead"
                value={draft}
                className="cn-tool-approval-reason-input min-w-0"
                onChange={(event) => setDraft(event.target.value)}
                onKeyDown={(event) => {
                  if (event.nativeEvent.isComposing) return
                  if (event.key === "Enter") {
                    event.preventDefault()
                    denyWithReason()
                  } else if (event.key === "Escape") {
                    event.preventDefault()
                    closeReason()
                  }
                }}
              />
            </React.Suspense>
            <button
              type="button"
              data-slot="tool-approval-deny"
              className={cn(
                buttonVariants({ variant: "secondary", size: "sm" })
              )}
              onClick={denyWithReason}
            >
              Deny
            </button>
            <button
              type="button"
              className={cn(
                buttonVariants({ variant: "ghost", size: "sm" }),
                "cn-tool-approval-quiet"
              )}
              onClick={closeReason}
            >
              Cancel
            </button>
          </>
        ) : (
          <>
            {isHighRisk ? (
              <HoldButton
                size="sm"
                variant="destructive"
                disabled={isBusy}
                onHoldComplete={onApprove}
              >
                {holdLabel}
              </HoldButton>
            ) : (
              <span
                data-slot="tool-approval-split"
                className="cn-tool-approval-split flex items-center"
              >
                <Button
                  ref={allowRef}
                  data-slot="tool-approval-allow"
                  size="sm"
                  loading={isBusy}
                  onClick={onApprove}
                >
                  {approveLabel}
                  {isComposer ? (
                    <Kbd
                      className="cn-tool-approval-kbd"
                      data-icon="inline-end"
                    >
                      ↵
                    </Kbd>
                  ) : null}
                </Button>
                {canAlwaysAllow ? (
                  <ToolApprovalScopeMenu
                    scopes={scopes}
                    label="More ways to allow"
                    disabled={isBusy}
                    onSelect={onAlwaysAllow}
                  >
                    <IconPlaceholder
                      lucide="ChevronDownIcon"
                      tabler="IconChevronDown"
                      hugeicons="ArrowDown01Icon"
                      phosphor="CaretDownIcon"
                      remixicon="RiArrowDownSLine"
                    />
                  </ToolApprovalScopeMenu>
                ) : null}
              </span>
            )}
            {onApproveAll && total !== undefined && total > 1 ? (
              <button
                type="button"
                disabled={isBusy}
                className={cn(
                  buttonVariants({ variant: "ghost", size: "sm" }),
                  "cn-tool-approval-quiet"
                )}
                onClick={onApproveAll}
              >
                {approveAllLabel ?? `Allow all ${total}`}
              </button>
            ) : null}
            {onDeny ? (
              <button
                ref={denyRef}
                type="button"
                disabled={isBusy}
                data-slot="tool-approval-deny"
                className={cn(
                  buttonVariants({ variant: "ghost", size: "sm" }),
                  "cn-tool-approval-quiet"
                )}
                onClick={askReason ? openReason : () => onDeny()}
              >
                Deny
                {isComposer ? (
                  <Kbd className="cn-tool-approval-kbd" data-icon="inline-end">
                    Esc
                  </Kbd>
                ) : null}
              </button>
            ) : null}
          </>
        )}
      </div>
      <span className="sr-only" aria-live="polite">
        {status === "approving" ? "Allowing" : ""}
      </span>
    </div>
  )
}

/** "Always allowed `web.fetch` in this project". */
function ToolApprovalSentence({
  sentence,
  tool,
}: {
  sentence: { before: string; after?: string }
  tool: string
}) {
  return (
    <>
      {sentence.before} <code>{tool}</code>
      {sentence.after ? ` ${sentence.after}` : null}
    </>
  )
}

function ToolApprovalDescription({
  className,
  ...props
}: React.ComponentProps<"p">) {
  return (
    <p
      data-slot="tool-approval-description"
      className={cn("cn-tool-approval-description", className)}
      {...props}
    />
  )
}

type ToolApprovalDetailsProps = React.ComponentProps<"div"> & {
  open?: boolean
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
}

/** The arguments worth reading before an answer, as label and value rows. */
function ToolApprovalParameters({
  className,
  ...props
}: React.ComponentProps<"dl">) {
  return (
    <dl
      data-slot="tool-approval-parameters"
      className={cn("cn-tool-approval-parameters grid", className)}
      {...props}
    />
  )
}

/** The rest of the arguments, behind Show details. */
function ToolApprovalDetails({
  open,
  defaultOpen = false,
  onOpenChange,
  className,
  children,
  ...props
}: ToolApprovalDetailsProps) {
  const [isOpen, setOpen] = useControllable(open, defaultOpen, onOpenChange)
  const panelId = React.useId()
  return (
    <div
      data-slot="tool-approval-details"
      data-open={isOpen ? "" : undefined}
      className={cn("cn-tool-approval-details flex flex-col", className)}
      {...props}
    >
      <button
        type="button"
        aria-expanded={isOpen}
        aria-controls={panelId}
        className={cn(
          buttonVariants({ variant: "ghost", size: "xs" }),
          "cn-tool-approval-details-trigger self-start"
        )}
        onClick={() => setOpen(!isOpen)}
      >
        {isOpen ? "Hide details" : "Show details"}
        <IconPlaceholder
          data-icon="inline-end"
          className="cn-tool-approval-details-chevron"
          lucide="ChevronDownIcon"
          tabler="IconChevronDown"
          hugeicons="ArrowDown01Icon"
          phosphor="CaretDownIcon"
          remixicon="RiArrowDownSLine"
        />
      </button>
      <div
        id={panelId}
        inert={!isOpen}
        data-open={isOpen ? "" : undefined}
        className="cn-agent-disclosure-panel grid"
      >
        <div className="cn-agent-disclosure-panel-inner min-h-0 overflow-hidden">
          <ToolApprovalParameters>{children}</ToolApprovalParameters>
        </div>
      </div>
    </div>
  )
}

/** One argument: its name and value. */
function ToolApprovalParameter({
  label,
  className,
  children,
  ...props
}: React.ComponentProps<"div"> & { label: React.ReactNode }) {
  return (
    <div
      data-slot="tool-approval-parameter"
      className={cn("cn-tool-approval-parameter grid", className)}
      {...props}
    >
      <dt className="cn-tool-approval-parameter-label">{label}</dt>
      <dd className="cn-tool-approval-parameter-value min-w-0">{children}</dd>
    </div>
  )
}

/** A command or a query, wrapped rather than scrolled. */
function ToolApprovalCode({
  code,
  language = "bash",
  className,
  ...props
}: Omit<React.ComponentProps<"div">, "children"> & {
  code: string
  language?: string
}) {
  return (
    <SyntaxHighlight
      data-slot="tool-approval-code"
      variant="plain"
      code={code}
      language={language}
      className={className}
      {...props}
    >
      <SyntaxHighlightContent wrap />
    </SyntaxHighlight>
  )
}

export {
  ToolApproval,
  ToolApprovalCode,
  ToolApprovalDescription,
  ToolApprovalDetails,
  ToolApprovalParameter,
  ToolApprovalParameters,
  type ToolApprovalDecision,
  type ToolApprovalScope,
  type ToolApprovalStatus,
}
