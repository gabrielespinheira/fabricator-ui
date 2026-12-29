// What Tool Approval decides outside rendering: the sentence once the
// person answered, and which answer a composer shortcut gives.

type ToolApprovalScope = { id: string; label: string }

/**
 * How an answer was given: once, always within a scope, or `automatic` when a
 * rule or the agent's mode answered without asking the person.
 */
type ToolApprovalDecision =
  { kind: "once" } | { kind: "always"; scope: string } | { kind: "automatic" }

const lowerFirst = (text: string) =>
  text.charAt(0).toLowerCase() + text.slice(1)

/**
 * A choice in Allow's menu: "Always allow in this project". An agent's own
 * words for it ("Yes, and accept edits") stay as they are.
 */
function getToolApprovalScopeLabel(scope: ToolApprovalScope) {
  if (/^(always|allow|yes)\b/i.test(scope.label)) return scope.label
  return `Always allow ${lowerFirst(scope.label)}`
}

/**
 * What was decided, as the words around the tool's name: "You denied
 * `git push`", "Always allowed `web.fetch` in this project".
 */
function getToolApprovalSentence(
  status: "approved" | "denied",
  decision: ToolApprovalDecision | undefined,
  scopes: readonly ToolApprovalScope[]
): { before: string; after?: string } {
  if (decision?.kind === "automatic") {
    return {
      before: status === "denied" ? "Denied" : "Allowed",
      after: "automatically",
    }
  }
  if (status === "denied") return { before: "You denied" }
  if (decision?.kind !== "always") return { before: "You allowed" }
  const scope = scopes.find((candidate) => candidate.id === decision.scope)
  return {
    before: "Always allowed",
    after: scope ? lowerFirst(scope.label) : undefined,
  }
}

/**
 * The answer a key gives in the composer's place: Esc denies, ⌘↵ (Ctrl+↵)
 * always allows. A plain ↵ is left to the focused button, Allow once.
 */
function getToolApprovalShortcut(
  event: { key: string; metaKey?: boolean; ctrlKey?: boolean },
  { canAlwaysAllow, canDeny }: { canAlwaysAllow: boolean; canDeny: boolean }
) {
  if (event.key === "Escape") return canDeny ? ("deny" as const) : undefined
  if (event.key !== "Enter" || !(event.metaKey || event.ctrlKey)) return
  return canAlwaysAllow ? ("always" as const) : undefined
}

export {
  getToolApprovalScopeLabel,
  getToolApprovalSentence,
  getToolApprovalShortcut,
  type ToolApprovalDecision,
  type ToolApprovalScope,
}
