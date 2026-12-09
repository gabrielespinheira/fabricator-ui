"use client"

import * as React from "react"
import { BookOpenIcon, FolderIcon } from "@fabricator-ui/icons"
import { GithubIcon, LinearIcon, SentryIcon } from "@fabricator-ui/icons/brands"
import { FileTypeIcon } from "@fabricator-ui/icons/files"

import { Avatar, AvatarFallback } from "@/styles/radix-fabricator/ui/avatar"
import {
  ChatInput,
  ChatInputActions,
  ChatInputCommands,
  ChatInputFooter,
  ChatInputSubmit,
  ChatInputTextarea,
  type ChatInputCommand,
  type ChatInputPart,
} from "@/styles/radix-fabricator/ui/chat-input"

function file(path: string): ChatInputCommand {
  const name = path.split("/").at(-1) ?? path
  return {
    value: name,
    description: path.split("/").slice(0, -1).join("/"),
    icon: <FileTypeIcon name={name} kind="file" />,
    group: "Files",
    target: { kind: "file", id: path },
  }
}

function person(name: string, team: string): ChatInputCommand {
  return {
    value: name,
    description: team,
    icon: (
      <Avatar size="sm">
        <AvatarFallback>
          {name
            .split(" ")
            .map((word) => word[0])
            .join("")}
        </AvatarFallback>
      </Avatar>
    ),
    group: "People",
    target: { kind: "person", id: name.toLowerCase().replace(" ", "-") },
  }
}

const MENTIONS: ChatInputCommand[] = [
  file("src/payments/checkout.ts"),
  {
    value: "payments",
    description: "src/payments",
    icon: <FolderIcon />,
    group: "Files",
    target: { kind: "folder", id: "src/payments" },
    items: [
      file("src/payments/checkout.ts"),
      file("src/payments/checkout.test.ts"),
      file("src/payments/apple-pay.ts"),
    ],
  },
  file("src/payments/apple-pay.ts"),
  {
    value: "Checkout runbook",
    description: "Notion",
    icon: <BookOpenIcon />,
    group: "Docs",
    target: { kind: "doc", id: "checkout-runbook" },
  },
  person("Maya Okafor", "Payments"),
  person("Theo Lindqvist", "Web platform"),
  {
    value: "linear",
    description: "Read and update issues",
    icon: <LinearIcon />,
    group: "Tools",
    badge: "MCP",
    target: { kind: "tool", id: "linear" },
  },
  {
    value: "sentry",
    description: "Search errors by release",
    icon: <SentryIcon />,
    group: "Tools",
    badge: "MCP",
    target: { kind: "tool", id: "sentry" },
  },
  {
    value: "github",
    description: "Pull requests and checks",
    icon: <GithubIcon />,
    group: "Tools",
    isConnected: false,
    target: { kind: "tool", id: "github" },
  },
]

function describeParts(parts: ChatInputPart[]) {
  return parts
    .filter((part) => part.type === "mention")
    .map((part) => `${part.kind} ${part.id}`)
    .join(", ")
}

export function ChatInputMentionMenu() {
  const [sent, setSent] = React.useState<string | null>(null)
  const [note, setNote] = React.useState<string | null>(null)

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-3">
      <ChatInput
        onSubmit={(_text, parts) =>
          setSent(describeParts(parts) || "No mentions")
        }
      >
        <ChatInputTextarea
          mentionChips
          placeholder="Type @ to mention a file, a doc, a person or a tool"
        />
        <ChatInputFooter>
          <ChatInputActions>
            <ChatInputSubmit />
          </ChatInputActions>
        </ChatInputFooter>
        <ChatInputCommands
          sigil="@"
          title="Mention"
          commands={MENTIONS}
          groupFilter
          emptyText="Nothing matches."
          onBrowse={() => setNote("A file picker would open here.")}
          browseLabel="Browse files…"
          onConnect={(command) =>
            setNote(`Connecting ${command.value} would open its sign-in.`)
          }
        />
      </ChatInput>
      <p role="status" className="min-h-5 text-sm text-muted-foreground">
        {sent ? `Sent with ${sent}` : note}
      </p>
    </div>
  )
}
