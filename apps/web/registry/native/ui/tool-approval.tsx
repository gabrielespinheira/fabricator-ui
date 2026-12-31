import * as React from "react"
import { ChevronDownIcon } from "@fabricator-ui/icons-react-native"
import { cn } from "cn"
import { AccessibilityInfo, Pressable, View } from "react-native"

import {
  getToolApprovalScopeLabel,
  getToolApprovalSentence,
  type ToolApprovalDecision,
  type ToolApprovalScope,
} from "@/registry/fabricator/shared/lib/tool-approval-model"
import {
  useAuxiliaryIconSize,
  useControllable,
} from "@/registry/native/ui/agent-status"
import { Button } from "@/registry/native/ui/button"
import { DisclosurePanel } from "@/registry/native/ui/collapsible"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/registry/native/ui/dropdown-menu"
import { HoldButton } from "@/registry/native/ui/hold-button"
import { Input } from "@/registry/native/ui/input"
import {
  SyntaxHighlight,
  SyntaxHighlightContent,
} from "@/registry/native/ui/syntax-highlight"
import { renderTextChildren, Text, TextStyle } from "@/registry/native/ui/text"

// Tool Approval: an agent asks before it runs a tool. A small card asks the
// question, shows what would run, and answers with one press: Allow once,
// with the ways to always allow in its menu, or Deny, which can ask why. A
// risky tool holds to allow instead. Once decided, or expired, it is one line
// of the transcript.

type ToolApprovalStatus =
  "pending" | "approving" | "approved" | "denied" | "expired" | "error"

const DEFAULT_SCOPES: readonly ToolApprovalScope[] = [
  { id: "chat", label: "In this chat" },
  { id: "project", label: "In this project" },
]

const CLOSED_LABELS = {
  expired: "You didn't answer, so the agent moved on",
  error: "Your answer didn't go through",
}

type ToolApprovalProps = Omit<React.ComponentProps<typeof View>, "children"> & {
  status: ToolApprovalStatus
  /** The question. It names the tool by default: "Allow web.fetch?" */
  title?: React.ReactNode
  /** The tool's own name, in monospace: in the question, or the line after it. */
  tool: string
  /** A risky tool holds to allow and can't be always allowed. */
  risk?: "default" | "high"
  /** `composer` sits where the message box was. */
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
  children?: React.ReactNode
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
  onApprove,
  onAlwaysAllow,
  onDeny,
  onApproveAll,
  approveAllLabel,
  onRetry,
  onUndo,
  className,
  children,
  ...props
}: ToolApprovalProps) {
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

  const isClosed = status === "expired" || status === "error"
  if (isClosed || status === "approved" || status === "denied") {
    const sentence = isClosed
      ? undefined
      : getToolApprovalSentence(status, decision, scopes)
    const action =
      isClosed && onRetry
        ? { label: "Ask again", onPress: onRetry }
        : onUndo && decision?.kind === "always"
          ? { label: "Undo", onPress: onUndo }
          : undefined
    return (
      <View
        data-slot="tool-approval"
        data-status={status}
        className={cn(
          "cn-agent-line cn-tool-approval-decided min-w-0 flex-row flex-wrap items-center",
          className
        )}
        {...props}
      >
        <Text className="cn-agent-line-text cn-tool-approval-decided-label shrink">
          {isClosed ? CLOSED_LABELS[status] : null}
          {sentence ? (
            <>
              {sentence.before}{" "}
              <Text className="cn-agent-line-code">{tool}</Text>
              {sentence.after ? ` ${sentence.after}` : null}
            </>
          ) : null}
        </Text>
        {reason ? (
          <Text
            data-slot="tool-approval-reason"
            className="cn-agent-line-text cn-tool-approval-reason shrink"
          >
            “{reason}”
          </Text>
        ) : null}
        {action ? (
          <Pressable
            role="button"
            hitSlop={10}
            className="cn-tool-approval-link shrink-0"
            onPress={action.onPress}
          >
            <Text className="cn-tool-approval-link-text">{action.label}</Text>
          </Pressable>
        ) : null}
      </View>
    )
  }

  const isQueued = total !== undefined && index !== undefined && total > 1
  const aside = [
    isQueued ? `${index} of ${total}` : undefined,
    riskLabel,
  ].filter(Boolean)

  return (
    <View
      role="group"
      accessibilityLabel={
        typeof title === "string" ? title : title ? undefined : `Allow ${tool}?`
      }
      data-slot="tool-approval"
      data-status={status}
      data-risk={risk}
      data-placement={placement}
      className={cn("cn-tool-approval", className)}
      {...props}
    >
      <View
        data-slot="tool-approval-header"
        className="cn-tool-approval-header flex-row items-baseline"
      >
        <Text className="cn-tool-approval-title min-w-0 flex-1">
          {title ?? (
            <>
              Allow <Text className="cn-tool-approval-title-tool">{tool}</Text>?
            </>
          )}
        </Text>
        {aside.length > 0 ? (
          <Text className="cn-tool-approval-aside shrink-0">
            {aside.join(" · ")}
          </Text>
        ) : null}
      </View>
      {children ? (
        <View data-slot="tool-approval-body" className="cn-tool-approval-body">
          {renderTextChildren(children)}
        </View>
      ) : title !== undefined ? (
        // Nothing says what would run, so the tool's name does.
        <Text className="cn-tool-approval-tool">{tool}</Text>
      ) : null}
      <View
        data-slot="tool-approval-actions"
        className="cn-tool-approval-actions flex-row flex-wrap items-center"
      >
        {isAskingReason && !isBusy ? (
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
              className="cn-tool-approval-quiet"
              onPress={() => setIsAskingReason(false)}
            >
              Cancel
            </Button>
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
              <View
                data-slot="tool-approval-split"
                className="cn-tool-approval-split flex-row items-center"
              >
                <Button
                  data-slot="tool-approval-allow"
                  data-joined={canAlwaysAllow}
                  size="sm"
                  loading={isBusy}
                  className="cn-tool-approval-split-main"
                  onPress={onApprove}
                >
                  {approveLabel}
                </Button>
                {canAlwaysAllow ? (
                  <DropdownMenu>
                    <DropdownMenuTrigger
                      render={
                        <Button
                          data-slot="tool-approval-scope-trigger"
                          size="icon-sm"
                          disabled={isBusy}
                          accessibilityLabel="More ways to allow"
                          className="cn-tool-approval-split-menu"
                        />
                      }
                    >
                      <ChevronDownIcon />
                    </DropdownMenuTrigger>
                    <DropdownMenuContent>
                      <DropdownMenuGroup>
                        {scopes.map((scope) => (
                          <DropdownMenuItem
                            key={scope.id}
                            onPress={() => onAlwaysAllow(scope.id)}
                          >
                            {getToolApprovalScopeLabel(scope)}
                          </DropdownMenuItem>
                        ))}
                      </DropdownMenuGroup>
                    </DropdownMenuContent>
                  </DropdownMenu>
                ) : null}
              </View>
            )}
            {onApproveAll && total !== undefined && total > 1 ? (
              <Button
                variant="ghost"
                size="sm"
                disabled={isBusy}
                className="cn-tool-approval-quiet"
                onPress={onApproveAll}
              >
                {approveAllLabel ?? `Allow all ${total}`}
              </Button>
            ) : null}
            {onDeny ? (
              <Button
                data-slot="tool-approval-deny"
                variant="ghost"
                size="sm"
                disabled={isBusy}
                className="cn-tool-approval-quiet"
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

/** The arguments worth reading before an answer, as label and value rows. */
function ToolApprovalParameters({
  className,
  ...props
}: React.ComponentProps<typeof View>) {
  return (
    <View
      data-slot="tool-approval-parameters"
      className={cn("cn-tool-approval-parameters", className)}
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
  const iconSize = useAuxiliaryIconSize(14)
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
            <ChevronDownIcon size={iconSize} />
          </TextStyle>
        </View>
      </Pressable>
      <DisclosurePanel isOpen={isOpen} className="cn-agent-disclosure-panel">
        <View className="cn-agent-disclosure-panel-inner">
          <ToolApprovalParameters>{children}</ToolApprovalParameters>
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
        {renderTextChildren(children)}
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
