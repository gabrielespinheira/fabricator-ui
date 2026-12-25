import { describe, expect, it } from "vitest"

import {
  getToolApprovalDecidedLabel,
  getToolApprovalShortcut,
} from "./tool-approval-model"

const SCOPES = [
  { id: "chat", label: "In this chat" },
  { id: "project", label: "In this project" },
]

describe("getToolApprovalDecidedLabel", () => {
  it("says how it was allowed", () => {
    expect(getToolApprovalDecidedLabel("approved", undefined, SCOPES)).toBe(
      "Allowed once"
    )
    expect(
      getToolApprovalDecidedLabel(
        "approved",
        { kind: "always", scope: "project" },
        SCOPES
      )
    ).toBe("Always allowed in this project")
  })

  it("falls back to a plain label for a scope it doesn't know", () => {
    expect(
      getToolApprovalDecidedLabel(
        "approved",
        { kind: "always", scope: "workspace" },
        SCOPES
      )
    ).toBe("Always allowed")
  })

  it("says denied", () => {
    expect(getToolApprovalDecidedLabel("denied", undefined, SCOPES)).toBe(
      "Denied"
    )
  })

  it("says when nobody was asked", () => {
    const automatic = { kind: "automatic" } as const
    expect(getToolApprovalDecidedLabel("approved", automatic, SCOPES)).toBe(
      "Allowed automatically"
    )
    expect(getToolApprovalDecidedLabel("denied", automatic, SCOPES)).toBe(
      "Denied automatically"
    )
  })
})

describe("getToolApprovalShortcut", () => {
  const can = { canAlwaysAllow: true, canDeny: true }

  it("denies on Escape", () => {
    expect(getToolApprovalShortcut({ key: "Escape" }, can)).toBe("deny")
  })

  it("always allows on ⌘↵ or Ctrl+↵", () => {
    expect(getToolApprovalShortcut({ key: "Enter", metaKey: true }, can)).toBe(
      "always"
    )
    expect(getToolApprovalShortcut({ key: "Enter", ctrlKey: true }, can)).toBe(
      "always"
    )
  })

  it("leaves a plain Enter to the focused button", () => {
    expect(getToolApprovalShortcut({ key: "Enter" }, can)).toBeUndefined()
  })

  it("does nothing for an action that isn't offered", () => {
    const none = { canAlwaysAllow: false, canDeny: false }
    expect(getToolApprovalShortcut({ key: "Escape" }, none)).toBeUndefined()
    expect(
      getToolApprovalShortcut({ key: "Enter", metaKey: true }, none)
    ).toBeUndefined()
  })
})
