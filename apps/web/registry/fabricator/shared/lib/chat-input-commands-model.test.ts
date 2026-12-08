import { describe, expect, it } from "vitest"

import {
  applyChatInputChoice,
  getChatInputArgumentHint,
  getChatInputMissingArgument,
  groupChatInputCommands,
  mergeChatInputCommands,
  parseChatInputCommandDraft,
  splitChatInputMatch,
  type ChatInputCommandShape,
} from "./chat-input-commands-model"

const deploy: ChatInputCommandShape = {
  value: "deploy",
  group: "Agent",
  args: [
    { name: "branch", required: true },
    {
      name: "environment",
      required: true,
      choices: [{ value: "preview" }, { value: "staging" }],
    },
    { name: "note", placeholder: "--dry-run" },
  ],
}
const review: ChatInputCommandShape = { value: "review", group: "Agent" }
const summarize: ChatInputCommandShape = { value: "summarize", group: "Chat" }
const model: ChatInputCommandShape = { value: "model", group: "Chat" }
const help: ChatInputCommandShape = { value: "help" }
const commands = [deploy, review, summarize, model, help]

describe("groupChatInputCommands", () => {
  it("puts recent commands first, then each group in order, on an empty query", () => {
    const groups = groupChatInputCommands(commands, {
      query: "",
      recent: ["summarize", "deploy", "gone"],
    })
    expect(
      groups.map((group) => [
        group.label,
        group.commands.map((command) => command.value),
      ])
    ).toEqual([
      ["Recent", ["summarize", "deploy"]],
      ["Agent", ["review"]],
      ["Chat", ["model"]],
      [undefined, ["help"]],
    ])
  })

  it("flattens to one list of matches while typing", () => {
    const groups = groupChatInputCommands(commands, {
      query: "m",
      recent: ["summarize"],
    })
    expect(groups).toHaveLength(1)
    expect(groups[0].label).toBeUndefined()
    expect(groups[0].commands.map((command) => command.value)).toEqual([
      "model",
      "summarize",
    ])
  })

  it("leaves out groups with nothing in them", () => {
    expect(groupChatInputCommands([], { query: "" })).toEqual([])
  })
})

describe("mergeChatInputCommands", () => {
  it("adds remote commands after local ones, without repeating a name", () => {
    const merged = mergeChatInputCommands(
      [review, help],
      [
        { value: "help", group: "Server" },
        { value: "eval", group: "Server" },
      ]
    )
    expect(merged.map((command) => command.value)).toEqual([
      "review",
      "help",
      "eval",
    ])
  })
})

describe("splitChatInputMatch", () => {
  it("finds the typed letters in a name, ignoring case", () => {
    expect(splitChatInputMatch("Review", "vi")).toEqual({
      before: "Re",
      match: "vi",
      after: "ew",
    })
  })

  it("returns the whole name when nothing matches", () => {
    expect(splitChatInputMatch("review", "")).toEqual({
      before: "review",
      match: "",
      after: "",
    })
    expect(splitChatInputMatch("review", "zz").before).toBe("review")
  })
})

describe("parseChatInputCommandDraft", () => {
  it("is null until a command with arguments is followed by a space", () => {
    expect(parseChatInputCommandDraft("/deploy", "/", commands)).toBeNull()
    expect(parseChatInputCommandDraft("/review ", "/", commands)).toBeNull()
    expect(
      parseChatInputCommandDraft("hello /deploy ", "/", commands)
    ).toBeNull()
    expect(parseChatInputCommandDraft("/nope ", "/", commands)).toBeNull()
  })

  it("starts on the first argument after the space", () => {
    const draft = parseChatInputCommandDraft("/deploy ", "/", commands)
    expect(draft?.command.value).toBe("deploy")
    expect(draft?.activeIndex).toBe(0)
    expect(draft?.query).toBe("")
    expect(draft?.args).toEqual({ branch: "", environment: "", note: "" })
  })

  it("reads arguments by position, the last one taking the rest", () => {
    const draft = parseChatInputCommandDraft(
      "/deploy feat/x staging ship it now",
      "/",
      commands
    )
    expect(draft?.args).toEqual({
      branch: "feat/x",
      environment: "staging",
      note: "ship it now",
    })
    expect(draft?.activeIndex).toBe(2)
  })

  it("follows the argument being typed and the one a space moves to", () => {
    const typing = parseChatInputCommandDraft(
      "/deploy feat/x st",
      "/",
      commands
    )
    expect(typing?.activeIndex).toBe(1)
    expect(typing?.query).toBe("st")
    const next = parseChatInputCommandDraft("/deploy feat/x ", "/", commands)
    expect(next?.activeIndex).toBe(1)
    expect(next?.query).toBe("")
  })

  it("lists required arguments still empty", () => {
    const draft = parseChatInputCommandDraft("/deploy feat/x", "/", commands)
    expect(draft?.missing.map((argument) => argument.name)).toEqual([
      "environment",
    ])
  })
})

describe("getChatInputArgumentHint", () => {
  it("shows the arguments still to type, the next one current", () => {
    const draft = parseChatInputCommandDraft("/deploy feat/x ", "/", commands)
    expect(draft && getChatInputArgumentHint(draft)).toEqual([
      { label: "<environment>", isCurrent: true },
      { label: "[--dry-run]", isCurrent: false },
    ])
  })

  it("keeps the argument being typed out of the hint", () => {
    const draft = parseChatInputCommandDraft("/deploy fe", "/", commands)
    expect(draft && getChatInputArgumentHint(draft)).toEqual([
      { label: "<environment>", isCurrent: false },
      { label: "[--dry-run]", isCurrent: false },
    ])
  })

  it("is empty once every argument has a value", () => {
    const draft = parseChatInputCommandDraft(
      "/deploy feat/x staging go",
      "/",
      commands
    )
    expect(draft && getChatInputArgumentHint(draft)).toEqual([])
  })
})

describe("getChatInputMissingArgument", () => {
  it("names the first required argument still empty", () => {
    const draft = parseChatInputCommandDraft("/deploy ", "/", commands)
    expect(draft && getChatInputMissingArgument(draft, "/")).toBe(
      "Type the branch for /deploy"
    )
  })

  it("is null when the required arguments are in", () => {
    const draft = parseChatInputCommandDraft("/deploy a b", "/", commands)
    expect(draft && getChatInputMissingArgument(draft, "/")).toBeNull()
  })
})

describe("applyChatInputChoice", () => {
  it("replaces the argument being typed with the choice and a space", () => {
    const draft = parseChatInputCommandDraft("/deploy feat/x st", "/", commands)
    expect(
      draft && applyChatInputChoice("/deploy feat/x st", draft, "staging")
    ).toBe("/deploy feat/x staging ")
  })

  it("fills an empty argument", () => {
    const draft = parseChatInputCommandDraft("/deploy feat/x ", "/", commands)
    expect(
      draft && applyChatInputChoice("/deploy feat/x ", draft, "preview")
    ).toBe("/deploy feat/x preview ")
  })
})
