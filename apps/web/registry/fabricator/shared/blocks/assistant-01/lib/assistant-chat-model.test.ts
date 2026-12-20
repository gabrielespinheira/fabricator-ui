import { describe, expect, it } from "vitest"

import { type AssistantArtifact } from "@/registry/fabricator/shared/blocks/assistant-01/lib/assistant-artifact-model"
import {
  formatChatAsMarkdown,
  formatFileSize,
  getAssistantSources,
  getChatArtifacts,
  getChatTitle,
  groupAssistantChats,
  searchAssistantChats,
  splitIntoChunks,
  toMarkdownFileName,
} from "@/registry/fabricator/shared/blocks/assistant-01/lib/assistant-chat-model"
import { type ChainStep } from "@/registry/fabricator/shared/lib/chain-of-thought-model"
import {
  createThreadTree,
  type ThreadNode,
} from "@/registry/fabricator/shared/lib/thread-model"

const growth: AssistantArtifact = {
  id: "growth",
  title: "Growth by region",
  scope: "Q2 to Q3",
  source: "q3.csv",
  columns: [
    { key: "region", label: "Region", format: "text" },
    { key: "change", label: "Change", format: "change" },
  ],
  rows: [{ region: "EMEA", change: 18.4 }],
  chart: {
    label: "Change in MRR",
    index: "region",
    value: "change",
    isRanked: true,
  },
}

function reply(id: string, steps: ChainStep[]): ThreadNode {
  return {
    id,
    parentId: null,
    role: "assistant",
    run: { status: "success", steps },
  }
}

const artifactStep = (artifact: AssistantArtifact): ChainStep => ({
  id: `${artifact.id}-step`,
  type: "data",
  name: "artifact",
  data: artifact,
  status: "success",
})

describe("getChatArtifacts", () => {
  it("lists the artifacts of a conversation in order", () => {
    expect(
      getChatArtifacts([
        reply("a", [artifactStep(growth)]),
        reply("b", [artifactStep({ ...growth, id: "churn" })]),
      ]).map(({ id }) => id)
    ).toEqual(["growth", "churn"])
  })
})

describe("getAssistantSources", () => {
  it("names each page's site, and leaves out sources without a page", () => {
    expect(
      getAssistantSources(
        reply("a", [
          {
            id: "s",
            type: "sources",
            status: "success",
            sources: [
              { id: "1", title: "Benchmarks", url: "https://www.stripe.com/a" },
              { id: "2", title: "A note" },
            ],
          },
        ])
      )
    ).toEqual([
      {
        title: "Benchmarks",
        domain: "stripe.com",
        url: "https://www.stripe.com/a",
      },
    ])
  })
})

describe("splitIntoChunks", () => {
  it("keeps every character, a word and its spacing per chunk", () => {
    const text = "## Growth\n\n- **EMEA** grew 18%.\n"
    const chunks = splitIntoChunks(text)
    expect(chunks.join("")).toBe(text)
    expect(chunks).toEqual([
      "## ",
      "Growth\n\n",
      "- ",
      "**EMEA** ",
      "grew ",
      "18%.\n",
    ])
  })

  it("returns nothing for an empty reply", () => {
    expect(splitIntoChunks("")).toEqual([])
  })
})

describe("getChatTitle", () => {
  it("takes the first sentence", () => {
    expect(getChatTitle("Draft a launch email. Keep it short.")).toBe(
      "Draft a launch email"
    )
  })

  it("shortens a long question at a word", () => {
    expect(
      getChatTitle(
        "How does our churn compare with other B2B companies of our size and stage?"
      )
    ).toBe("How does our churn compare with other…")
  })

  it("names an empty message", () => {
    expect(getChatTitle("   ")).toBe("New chat")
  })
})

describe("groupAssistantChats", () => {
  const now = new Date("2026-11-24T15:00:00Z")
  const chat = (id: string, updatedAt: string, isPinned = false) => ({
    id,
    title: id,
    updatedAt,
    isPinned,
  })

  it("groups by calendar day, newest first, without empty groups", () => {
    const groups = groupAssistantChats(
      [
        chat("old", "2026-10-01T09:00:00Z"),
        chat("morning", "2026-11-24T08:00:00Z"),
        chat("last-night", "2026-11-23T23:30:00Z"),
        chat("week", "2026-11-19T09:00:00Z"),
        chat("now", "2026-11-24T14:30:00Z"),
      ],
      now
    )

    expect(
      groups.map((group) => [group.label, group.chats.map(({ id }) => id)])
    ).toEqual([
      ["Today", ["now", "morning"]],
      ["Yesterday", ["last-night"]],
      ["Previous 7 days", ["week"]],
      ["Older", ["old"]],
    ])
  })

  it("puts pinned chats first, and nowhere else", () => {
    const groups = groupAssistantChats(
      [
        chat("now", "2026-11-24T14:30:00Z"),
        chat("board", "2026-11-19T09:00:00Z", true),
      ],
      now
    )
    expect(
      groups.map((group) => [group.label, group.chats.map(({ id }) => id)])
    ).toEqual([
      ["Pinned", ["board"]],
      ["Today", ["now"]],
    ])
  })
})

describe("searchAssistantChats", () => {
  const chat = (
    id: string,
    title: string,
    updatedAt: string,
    text: string
  ) => ({
    id,
    title,
    updatedAt,
    isPinned: false,
    tree: createThreadTree([
      { id: `${id}-user`, role: "user", text, status: "sent" },
    ]),
  })
  const chats = [
    chat("email", "Launch email", "2026-11-20T09:00:00Z", "Weekly reports"),
    chat("board", "Board update", "2026-11-22T09:00:00Z", "Add the launch"),
    chat("sql", "Retention SQL", "2026-11-24T09:00:00Z", "Cohorts by month"),
  ]

  it("lists every chat, newest first, before anything is typed", () => {
    expect(
      searchAssistantChats(chats, "  ").map(({ chat }) => chat.id)
    ).toEqual(["sql", "board", "email"])
  })

  it("finds titles first, then words inside the chat with their place", () => {
    const results = searchAssistantChats(chats, "LAUNCH")
    expect(results.map(({ chat }) => chat.id)).toEqual(["email", "board"])
    expect(results[0]?.snippet).toBeNull()
    expect(results[1]?.snippet).toBe("Add the launch")
  })

  it("needs every word, in any order and accent", () => {
    expect(
      searchAssistantChats(chats, "month cohorts").map(({ chat }) => chat.id)
    ).toEqual(["sql"])
    expect(searchAssistantChats(chats, "réport")).toHaveLength(1)
    expect(searchAssistantChats(chats, "launch invoice")).toEqual([])
  })
})

describe("formatFileSize", () => {
  it("rounds to the unit people read", () => {
    expect(formatFileSize(900)).toBe("900 B")
    expect(formatFileSize(48_300)).toBe("47 KB")
    expect(formatFileSize(3_400_000)).toBe("3.2 MB")
  })
})

describe("formatChatAsMarkdown", () => {
  it("writes the title, each turn, what the steps did and the artifacts", () => {
    const messages: ThreadNode[] = [
      {
        id: "u",
        parentId: null,
        role: "user",
        text: "Compare us",
        attachments: [{ name: "q3.csv", size: 48_300 }],
        status: "sent",
      },
      reply("a", [
        {
          id: "t",
          type: "tool",
          name: "web_search",
          kind: "web",
          phrase: "Searched the web",
          status: "success",
        },
        {
          id: "m",
          type: "message",
          phase: "answer",
          text: "You're ahead.\n",
          status: "success",
        },
        artifactStep(growth),
      ]),
    ]

    expect(formatChatAsMarkdown("Benchmarks", messages)).toBe(
      "# Benchmarks\n\n## You\n\nCompare us\n\nAttached: q3.csv\n\n## Assistant\n\n_Searched the web_\n\nYou're ahead.\n\n**Growth by region**\n\n| Region | Change |\n| --- | ---: |\n| EMEA | +18.4% |\n"
    )
  })
})

describe("toMarkdownFileName", () => {
  it("makes a file name from the title", () => {
    expect(toMarkdownFileName("Q3 revenue: analysis!")).toBe(
      "q3-revenue-analysis.md"
    )
    expect(toMarkdownFileName("???")).toBe("chat.md")
  })
})
