import * as React from "react"
import {
  BanIcon,
  ChevronDownIcon,
  ShieldCheckIcon,
  ShieldIcon,
  TriangleAlertIcon,
} from "@fabricator-ui/icons-react-native"
import { cn } from "cn"
import { AccessibilityInfo, Pressable, View } from "react-native"

import {
  getToolApprovalDecidedLabel,
  type ToolApprovalDecision,
} from "@/registry/fabricator/shared/lib/tool-approval-model"
import { useControllable, useIconSize } from "@/registry/native/ui/agent-status"
import { Badge } from "@/registry/native/ui/badge"
import { Button } from "@/registry/native/ui/button"
import { DisclosurePanel } from "@/registry/native/ui/collapsible"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/registry/native/ui/dropdown-menu"
import { HoldButton } from "@/registry/native/ui/hold-button"
import { Input } from "@/registry/native/ui/input"
import {
  SyntaxHighlight,
  SyntaxHighlightContent,
} from "@/registry/native/ui/syntax-highlight"
import { renderTextChildren, Text, TextStyle } from "@/registry/native/ui/text"

// Tool Approval: an agent asks before it runs a tool. A lifted card names
// the tool and what it will do, with the details behind a disclosure, then
// Allow once, Always allow with a scope from a menu, and a quiet Deny, which
// can ask why. A risky tool holds to allow instead. Once decided it folds
// into one line, with the reason quoted under it.

type ToolApprovalStatus =
  "pending" | "approving" | "approved" | "denied" | "expired" | "error"

type ToolApprovalScope = { id: string; label: string }

// A command among the details sits on the details' well, so it drops its own.
const ToolApprovalParameterContext = React.createContext(false)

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

type ToolApprovalProps = Omit<React.ComponentProps<typeof View>, "children"> & {
  status: ToolApprovalStatus
  /** The question. "Allow this tool to run?" by default. */
  title?: string
  /** The tool's own name, in monospace. */
  tool: string
  /** A risky tool holds to allow and can't be always allowed. */
  risk?: "default" | "high"
  /** `composer` sits where the message box was. */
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
  children?: React.ReactNode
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
  ...props
}: ToolApprovalProps) {
  const iconSize = useIconSize()
  const [isAskingReason, setIsAskingReason] = React.useState(false)
  const [draft, setDraft] = React.useState("")
  const denyWithReason = () => onDeny?.(draft.trim() || undefined)
  const isBusy = status === "approving"
  const isHighRisk = risk === "high"
  const canAlwaysAllow =
    !isHighRisk && scopes.length > 0 && onAlwaysAllow !== undefined

  React.useEffect(() => {
    if (status === "approving") {
      AccessibilityInfo.announceForAccessibility("Allowing")
    }
  }, [status])

  if (status === "approved" || status === "denied") {
    return (
      <View
        data-slot="tool-approval"
        data-status={status}
        className={cn(
          "cn-tool-approval-decided min-w-0 flex-row items-center",
          reason && "flex-wrap",
          className
        )}
        {...props}
      >
        <TextStyle className="cn-tool-approval-decided-icon">
          {status === "approved" ? (
            <ShieldCheckIcon size={iconSize} />
          ) : (
            <BanIcon size={iconSize} />
          )}
        </TextStyle>
        <Text className="cn-tool-approval-decided-label">
          {getToolApprovalDecidedLabel(status, decision, scopes)}
        </Text>
        <Text
          numberOfLines={1}
          className={cn(
            "cn-tool-approval-decided-tool shrink",
            reason && "flex-1"
          )}
        >
          · {tool}
        </Text>
        {onUndo && decision?.kind === "always" ? (
          <Button
            variant="ghost"
            size="xs"
            className="cn-tool-approval-undo ms-auto"
            onPress={onUndo}
          >
            Undo
          </Button>
        ) : null}
        {reason ? (
          <Text
            data-slot="tool-approval-reason"
            className="cn-tool-approval-reason w-full"
          >
            “{reason}”
          </Text>
        ) : null}
      </View>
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
    <View
      role="group"
      accessibilityLabel={title}
      data-slot="tool-approval"
      data-status={status}
      data-risk={risk}
      data-placement={placement}
      className={cn("cn-tool-approval", className)}
      {...props}
    >
      <View
        data-slot="tool-approval-header"
        className="cn-tool-approval-header flex-row items-start"
      >
        <View
          aria-hidden
          data-slot="tool-approval-icon"
          data-risk={risk}
          className="cn-tool-approval-icon shrink-0 items-center justify-center"
        >
          <TextStyle className="cn-tool-approval-icon-text" data-risk={risk}>
            {isHighRisk ? (
              <TriangleAlertIcon size={iconSize} />
            ) : (
              <ShieldIcon size={iconSize} />
            )}
          </TextStyle>
        </View>
        {/* The status wraps under the title when the title would lose its
            room for whole words. The title caps at the row instead of
            shrinking: Yoga keeps a growing, shrinking item's line whole. */}
        <View className="cn-tool-approval-summary min-w-0 flex-1 flex-row flex-wrap items-start">
          <View className="cn-tool-approval-heading max-w-full min-w-0">
            <Text className="cn-tool-approval-title">{title}</Text>
            <Text numberOfLines={1} className="cn-tool-approval-tool">
              {tool}
            </Text>
          </View>
          {total !== undefined && index !== undefined && total > 1 ? (
            <Text className="cn-tool-approval-queue shrink-0">
              {index} of {total}
            </Text>
          ) : (
            <View className="cn-tool-approval-badge shrink-0 items-start">
              {badges.map((each) => (
                <View
                  key={each.label}
                  aria-hidden={each !== badge}
                  className={cn(
                    each !== badge && "h-0 overflow-hidden opacity-0"
                  )}
                >
                  <Badge variant={each.variant}>{each.label}</Badge>
                </View>
              ))}
            </View>
          )}
        </View>
      </View>
      {children ? (
        <View data-slot="tool-approval-body" className="cn-tool-approval-body">
          {renderTextChildren(children)}
        </View>
      ) : null}
      <View
        data-slot="tool-approval-actions"
        className="cn-tool-approval-actions flex-row flex-wrap items-center"
      >
        {isAskingReason && !isClosed && !isBusy ? (
          <>
            <Input
              autoFocus
              data-slot="tool-approval-reason-input"
              accessibilityLabel="Reason for denying"
              placeholder="Tell the agent what to do instead"
              returnKeyType="send"
              value={draft}
              className="cn-tool-approval-reason-input"
              onChangeText={setDraft}
              onSubmitEditing={denyWithReason}
            />
            <Button
              data-slot="tool-approval-deny"
              variant="secondary"
              size="sm"
              onPress={denyWithReason}
            >
              Deny
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="cn-tool-approval-deny"
              onPress={() => setIsAskingReason(false)}
            >
              Cancel
            </Button>
          </>
        ) : isClosed ? (
          onRetry ? (
            <Button variant="outline" size="sm" onPress={onRetry}>
              Ask again
            </Button>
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
                data-slot="tool-approval-allow"
                size="sm"
                loading={isBusy}
                onPress={onApprove}
              >
                Allow once
              </Button>
            )}
            {onApproveAll && total !== undefined && total > 1 ? (
              <Button
                variant="secondary"
                size="sm"
                disabled={isBusy}
                onPress={onApproveAll}
              >
                Allow all {total}
              </Button>
            ) : canAlwaysAllow ? (
              <View
                data-slot="tool-approval-always"
                className="cn-tool-approval-split flex-row items-center"
              >
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={isBusy}
                  data-joined={scopes.length > 1}
                  className="cn-tool-approval-split-main"
                  onPress={() => onAlwaysAllow(scopes[0].id)}
                >
                  Always allow
                </Button>
                {scopes.length > 1 ? (
                  <DropdownMenu>
                    <DropdownMenuTrigger
                      render={
                        <Button
                          variant="secondary"
                          size="icon-sm"
                          disabled={isBusy}
                          accessibilityLabel="Always allow options"
                          className="cn-tool-approval-split-menu"
                        />
                      }
                    >
                      <ChevronDownIcon />
                    </DropdownMenuTrigger>
                    <DropdownMenuContent>
                      <DropdownMenuGroup>
                        <DropdownMenuLabel>Always allow</DropdownMenuLabel>
                        {scopes.map((scope) => (
                          <DropdownMenuItem
                            key={scope.id}
                            onPress={() => onAlwaysAllow(scope.id)}
                          >
                            {scope.label}
                          </DropdownMenuItem>
                        ))}
                      </DropdownMenuGroup>
                    </DropdownMenuContent>
                  </DropdownMenu>
                ) : null}
              </View>
            ) : null}
            {onDeny ? (
              <Button
                data-slot="tool-approval-deny"
                variant="ghost"
                size="sm"
                disabled={isBusy}
                className="cn-tool-approval-deny ms-auto"
                onPress={
                  askReason ? () => setIsAskingReason(true) : () => onDeny()
                }
              >
                Deny
              </Button>
            ) : null}
          </>
        )}
      </View>
    </View>
  )
}

function ToolApprovalDescription({
  className,
  ...props
}: React.ComponentProps<typeof Text>) {
  return (
    <Text
      data-slot="tool-approval-description"
      className={cn("cn-tool-approval-description", className)}
      {...props}
    />
  )
}

type ToolApprovalDetailsProps = React.ComponentProps<typeof View> & {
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
  return (
    <View
      data-slot="tool-approval-details"
      className={cn("cn-tool-approval-details", className)}
      {...props}
    >
      <Pressable
        role="button"
        aria-expanded={isOpen}
        className="cn-tool-approval-details-trigger flex-row items-center self-start"
        onPress={() => setOpen(!isOpen)}
      >
        <Text className="cn-tool-approval-details-label">
          {isOpen ? "Hide details" : "Show details"}
        </Text>
        <View
          data-state={isOpen ? "open" : "closed"}
          className="cn-tool-approval-details-chevron"
        >
          <TextStyle className="cn-tool-approval-details-label">
            <ChevronDownIcon size={14} />
          </TextStyle>
        </View>
      </Pressable>
      <DisclosurePanel isOpen={isOpen} className="cn-agent-disclosure-panel">
        <View className="cn-agent-disclosure-panel-inner">
          <View className="cn-tool-approval-parameters">{children}</View>
        </View>
      </DisclosurePanel>
    </View>
  )
}

/** One argument: its name and value. */
function ToolApprovalParameter({
  label,
  className,
  children,
  ...props
}: React.ComponentProps<typeof View> & { label: string }) {
  return (
    <View
      data-slot="tool-approval-parameter"
      className={cn("cn-tool-approval-parameter", className)}
      {...props}
    >
      <Text className="cn-tool-approval-parameter-label">{label}</Text>
      <TextStyle className="cn-tool-approval-parameter-value">
        <ToolApprovalParameterContext value={true}>
          {renderTextChildren(children)}
        </ToolApprovalParameterContext>
      </TextStyle>
    </View>
  )
}

/** A command or a query, wrapped rather than scrolled. */
function ToolApprovalCode({
  code,
  language = "bash",
  className,
  ...props
}: Omit<React.ComponentProps<typeof View>, "children"> & {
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
