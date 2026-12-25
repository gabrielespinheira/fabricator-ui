// What Tool Approval decides outside rendering: the folded line once the
// person answered, and which answer a composer shortcut gives.

type ToolApprovalScope = { id: string; label: string }

/**
 * How an answer was given: once, always within a scope, or `automatic` when a
 * rule or the agent's mode answered without asking the person.
 */
type ToolApprovalDecision =
  { kind: "once" } | { kind: "always"; scope: string } | { kind: "automatic" }

/**
 * "Allowed once", "Always allowed in this project", "Allowed automatically",
 * "Denied".
 */
function getToolApprovalDecidedLabel(
  status: "approved" | "denied",
  decision: ToolApprovalDecision | undefined,
  scopes: readonly ToolApprovalScope[]
) {
  if (decision?.kind === "automatic")
    return status === "denied"
      ? "Denied automatically"
      : "Allowed automatically"
  if (status === "denied") return "Denied"
  if (decision?.kind !== "always") return "Allowed once"
  const scope = scopes.find((candidate) => candidate.id === decision.scope)
  return scope
    ? `Always allowed ${scope.label.toLowerCase()}`
    : "Always allowed"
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
  getToolApprovalDecidedLabel,
  getToolApprovalShortcut,
  type ToolApprovalDecision,
  type ToolApprovalScope,
}
