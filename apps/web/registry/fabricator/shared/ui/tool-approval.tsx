"use client"

// Tool Approval: an agent asks before it runs a tool. A lifted card names
// the tool and what it will do, with the details behind a disclosure, then
// one primary action (Allow once), Always allow with a scope, and a quiet
// Deny, which can ask why. A risky tool holds to allow instead. Once decided
// it folds into one line in the transcript, with the reason quoted under it.
// In the composer's place it takes focus and answers to ↵, ⌘↵ and Esc.
import * as React from "react"
import { cn } from "cn"

import {
  getToolApprovalDecidedLabel,
  getToolApprovalShortcut,
  type ToolApprovalDecision,
} from "@/registry/bases/__base__/lib/tool-approval-model"
import { useControllable } from "@/registry/bases/__base__/ui/agent-status"
import { Badge } from "@/registry/bases/__base__/ui/badge"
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

// A command among the details sits on the details' well, so it drops its own.
const ToolApprovalParameterContext = React.createContext(false)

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

const BADGES: Record<
  Exclude<ToolApprovalStatus, "approved" | "denied">,
  { label: string; variant: React.ComponentProps<typeof Badge>["variant"] }
> = {
  pending: { label: "Needs approval", variant: "warning" },
  approving: { label: "Approving", variant: "secondary" },
  expired: { label: "Expired", variant: "outline" },
  error: { label: "Failed", variant: "error" },
}

type ToolApprovalProps = Omit<React.ComponentProps<"div">, "title"> & {
  status: ToolApprovalStatus
  /** The question. "Allow this tool to run?" by default. */
  title?: React.ReactNode
  /** The tool's own name, in monospace. */
  tool: string
  /** A risky tool holds to allow and can't be always allowed. */
  risk?: "default" | "high"
  /** `composer` takes focus and answers to ↵, ⌘↵ and Esc. */
  placement?: "inline" | "composer"
  /** Where Always allow can apply. Hidden when empty. */
  scopes?: readonly ToolApprovalScope[]
  /** How it was decided, for the folded line once answered. */
  decision?: ToolApprovalDecision
  /**
   * The reason given with the answer, quoted under the folded line: what a
   * denial told the agent to do instead.
   */
  reason?: string
  /** Deny opens a field for an optional reason, which `onDeny` receives. */
  askReason?: boolean
  /** This request's place in a queue: "2 of 3". */
  index?: number
  total?: number
  /** Replaces the badge for `risk="high"`: "Can't be undone". */
  riskLabel?: string
  onApprove?: () => void
  onAlwaysAllow?: (scope: string) => void
  /** With `askReason`, called with the reason typed, if any. */
  onDeny?: (reason?: string) => void
  /** Shows "Allow all" on a queue. */
  onApproveAll?: () => void
  /** Shows "Ask again" once expired or failed. */
  onRetry?: () => void
  /** Shows Undo on an always-allowed line. */
  onUndo?: () => void
}

function ToolApprovalIcon({ risk }: { risk: "default" | "high" }) {
  return (
    <span
      aria-hidden
      data-slot="tool-approval-icon"
      data-risk={risk}
      className="cn-tool-approval-icon flex shrink-0 items-center justify-center"
    >
      {risk === "high" ? (
        <IconPlaceholder
          lucide="TriangleAlertIcon"
          tabler="IconAlertTriangle"
          hugeicons="Alert02Icon"
          phosphor="WarningIcon"
          remixicon="RiErrorWarningLine"
        />
      ) : (
        <IconPlaceholder
          lucide="ShieldIcon"
          tabler="IconShield"
          hugeicons="Shield01Icon"
          phosphor="ShieldIcon"
          remixicon="RiShieldLine"
        />
      )}
    </span>
  )
}

function ToolApproval({
  status,
  title = "Allow this tool to run?",
  tool,
  risk = "default",
  placement = "inline",
  scopes = DEFAULT_SCOPES,
  decision,
  reason,
  askReason = false,
  index,
  total,
  riskLabel = "Can't be undone",
  onApprove,
  onAlwaysAllow,
  onDeny,
  onApproveAll,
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

  if (status === "approved" || status === "denied") {
    return (
      <div
        data-slot="tool-approval"
        data-status={status}
        className={cn(
          "cn-tool-approval-decided flex min-w-0 items-center",
          reason && "flex-wrap",
          className
        )}
        {...props}
      >
        <span aria-hidden className="cn-tool-approval-decided-icon flex">
          {status === "approved" ? (
            <IconPlaceholder
              lucide="ShieldCheckIcon"
              tabler="IconShieldCheck"
              hugeicons="SecurityCheckIcon"
              phosphor="ShieldCheckIcon"
              remixicon="RiShieldCheckLine"
            />
          ) : (
            <IconPlaceholder
              lucide="BanIcon"
              tabler="IconBan"
              hugeicons="UnavailableIcon"
              phosphor="ProhibitIcon"
              remixicon="RiForbidLine"
            />
          )}
        </span>
        <span className="cn-tool-approval-decided-label">
          {getToolApprovalDecidedLabel(status, decision, scopes)}
        </span>
        <span aria-hidden>·</span>
        <span
          className={cn(
            "cn-tool-approval-tool min-w-0 truncate",
            reason && "flex-1"
          )}
        >
          {tool}
        </span>
        {onUndo && decision?.kind === "always" ? (
          <button
            type="button"
            className={cn(
              buttonVariants({ variant: "ghost", size: "xs" }),
              "cn-tool-approval-undo ms-auto"
            )}
            onClick={onUndo}
          >
            Undo
          </button>
        ) : null}
        {reason ? (
          <p
            data-slot="tool-approval-reason"
            className="cn-tool-approval-reason basis-full"
          >
            “{reason}”
          </p>
        ) : null}
      </div>
    )
  }

  const isClosed = status === "expired" || status === "error"
  const asking = isHighRisk
    ? { label: riskLabel, variant: "error" as const }
    : BADGES.pending
  // Asking and approving share the room of the longer badge: a shorter one
  // would give the title a line back, and the card would jump under the press.
  const badges = isClosed ? [BADGES[status]] : [asking, BADGES.approving]
  const badge = badges[isBusy ? 1 : 0]

  return (
    <div
      role="group"
      aria-labelledby={titleId}
      data-slot="tool-approval"
      data-status={status}
      data-risk={risk}
      data-placement={placement}
      className={cn(
        "cn-tool-approval @container/tool-approval flex flex-col",
        className
      )}
      onKeyDown={(event) => {
        onKeyDown?.(event)
        if (event.defaultPrevented || !isComposer || status !== "pending") {
          return
        }
        const shortcut = getToolApprovalShortcut(event, {
          canAlwaysAllow,
          canDeny: onDeny !== undefined,
        })
        if (!shortcut) return
        event.preventDefault()
        if (shortcut === "deny") onDeny?.()
        else if (defaultScope) onAlwaysAllow?.(defaultScope.id)
      }}
      {...props}
    >
      <div
        data-slot="tool-approval-header"
        className="cn-tool-approval-header flex items-start"
      >
        <ToolApprovalIcon risk={risk} />
        {/* The status wraps under the title when the title would lose its
            room for whole words. */}
        <div className="cn-tool-approval-summary flex min-w-0 flex-1 flex-wrap items-start">
          <div className="cn-tool-approval-heading flex min-w-0 flex-col">
            <span id={titleId} className="cn-tool-approval-title">
              {title}
            </span>
            <span className="cn-tool-approval-tool truncate">{tool}</span>
          </div>
          {total !== undefined && index !== undefined && total > 1 ? (
            <span className="cn-tool-approval-queue shrink-0 tabular-nums">
              {index} of {total}
            </span>
          ) : (
            <span className="cn-tool-approval-badge grid shrink-0 justify-items-start">
              {badges.map((each) => (
                <Badge
                  key={each.label}
                  variant={each.variant}
                  className={cn(
                    "col-start-1 row-start-1",
                    each !== badge && "invisible"
                  )}
                >
                  {each.label}
                </Badge>
              ))}
            </span>
          )}
        </div>
      </div>
      {children ? (
        <div
          data-slot="tool-approval-body"
          className="cn-tool-approval-body flex min-w-0 flex-col"
        >
          {children}
        </div>
      ) : null}
      <div
        data-slot="tool-approval-actions"
        className="cn-tool-approval-actions flex flex-wrap items-center"
      >
        {isAskingReason && !isClosed && !isBusy ? (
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
                "cn-tool-approval-deny"
              )}
              onClick={closeReason}
            >
              Cancel
            </button>
          </>
        ) : isClosed ? (
          onRetry ? (
            <button
              type="button"
              className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
              onClick={onRetry}
            >
              Ask again
            </button>
          ) : null
        ) : (
          <>
            {isHighRisk ? (
              <HoldButton
                size="sm"
                variant="destructive"
                disabled={isBusy}
                onHoldComplete={onApprove}
              >
                Hold to allow
              </HoldButton>
            ) : (
              <Button
                ref={allowRef}
                data-slot="tool-approval-allow"
                size="sm"
                loading={isBusy}
                onClick={onApprove}
              >
                Allow once
                {isComposer ? (
                  <Kbd className="cn-tool-approval-kbd" data-icon="inline-end">
                    ↵
                  </Kbd>
                ) : null}
              </Button>
            )}
            {onApproveAll && total !== undefined && total > 1 ? (
              <button
                type="button"
                disabled={isBusy}
                className={cn(
                  buttonVariants({ variant: "secondary", size: "sm" })
                )}
                onClick={onApproveAll}
              >
                Allow all {total}
              </button>
            ) : canAlwaysAllow ? (
              <span
                data-slot="tool-approval-always"
                className="cn-tool-approval-split flex items-center"
              >
                <button
                  type="button"
                  disabled={isBusy}
                  className={cn(
                    buttonVariants({ variant: "secondary", size: "sm" }),
                    "cn-tool-approval-split-main"
                  )}
                  onClick={() => onAlwaysAllow(defaultScope.id)}
                >
                  Always allow
                  {isComposer ? (
                    <Kbd
                      className="cn-tool-approval-kbd"
                      data-icon="inline-end"
                    >
                      ⌘↵
                    </Kbd>
                  ) : null}
                </button>
                {scopes.length > 1 ? (
                  <ToolApprovalScopeMenu
                    scopes={scopes}
                    label="Always allow options"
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
            ) : null}
            {onDeny ? (
              <button
                ref={denyRef}
                type="button"
                disabled={isBusy}
                data-slot="tool-approval-deny"
                className={cn(
                  buttonVariants({ variant: "ghost", size: "sm" }),
                  "cn-tool-approval-deny ms-auto"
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

/** The tool's arguments behind Show details, as label and value rows. */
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
          <dl className="cn-tool-approval-parameters grid">{children}</dl>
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
      <dd className="cn-tool-approval-parameter-value min-w-0">
        <ToolApprovalParameterContext value={true}>
          {children}
        </ToolApprovalParameterContext>
      </dd>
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
  const isInParameter = React.use(ToolApprovalParameterContext)
  return (
    <SyntaxHighlight
      data-slot="tool-approval-code"
      variant={isInParameter ? "plain" : "well"}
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
  type ToolApprovalDecision,
  type ToolApprovalScope,
  type ToolApprovalStatus,
}
