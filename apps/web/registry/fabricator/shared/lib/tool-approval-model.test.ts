import { describe, expect, it } from "vitest"

import {
  getToolApprovalScopeLabel,
  getToolApprovalSentence,
  getToolApprovalShortcut,
} from "./tool-approval-model"

const SCOPES = [
  { id: "chat", label: "In this chat" },
  { id: "project", label: "In this project" },
]

describe("getToolApprovalSentence", () => {
  it("says who decided, around the tool's name", () => {
    expect(getToolApprovalSentence("approved", undefined, SCOPES)).toEqual({
      before: "You allowed",
    })
    expect(getToolApprovalSentence("denied", undefined, SCOPES)).toEqual({
      before: "You denied",
    })
  })

  it("names the scope it is always allowed in", () => {
    const always = (scope: string) =>
      getToolApprovalSentence("approved", { kind: "always", scope }, SCOPES)
    expect(always("project")).toEqual({
      before: "Always allowed",
      after: "in this project",
    })
    expect(always("workspace")).toEqual({ before: "Always allowed" })
  })

  it("says when nobody was asked", () => {
    const automatic = { kind: "automatic" } as const
    expect(getToolApprovalSentence("approved", automatic, SCOPES)).toEqual({
      before: "Allowed",
      after: "automatically",
    })
    expect(getToolApprovalSentence("denied", automatic, SCOPES)).toEqual({
      before: "Denied",
      after: "automatically",
    })
  })
})

describe("getToolApprovalScopeLabel", () => {
  it("reads as the whole action", () => {
    expect(getToolApprovalScopeLabel(SCOPES[1]!)).toBe(
      "Always allow in this project"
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
