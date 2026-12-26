"use client"

import * as React from "react"
import {
  BugIcon,
  CpuIcon,
  FlaskConicalIcon,
  RocketIcon,
  ScanSearchIcon,
  TextIcon,
} from "@fabricator-ui/icons"

import {
  ChatInput,
  ChatInputActions,
  type ChatInputCommand,
  ChatInputCommands,
  ChatInputFooter,
  ChatInputSubmit,
  ChatInputTextarea,
} from "@/styles/base-fabricator/ui/chat-input"

const COMMANDS: ChatInputCommand[] = [
  {
    value: "deploy",
    description: "Ship a branch to an environment",
    icon: <RocketIcon />,
    group: "Agent",
    runs: true,
    args: [
      { name: "branch", required: true },
      {
        name: "environment",
        required: true,
        choices: [
          { value: "preview", description: "ui-8fq.vercel.app" },
          { value: "staging", description: "Deploy in progress" },
          {
            value: "production",
            description: "Needs approval",
            badge: "Approval",
          },
        ],
      },
      { name: "flags", placeholder: "--dry-run" },
    ],
  },
  {
    value: "review",
    description: "Look for bugs and risky changes",
    icon: <BugIcon />,
    group: "Agent",
  },
  {
    value: "eval",
    description: "Run an eval suite",
    icon: <FlaskConicalIcon />,
    group: "Agent",
    runs: true,
  },
  {
    value: "code-review",
    description: "Skill · reviews the current diff",
    icon: <ScanSearchIcon />,
    kind: "skill",
    group: "Agent",
    badge: "project",
  },
  {
    value: "summarize",
    description: "Sum up the conversation so far",
    icon: <TextIcon />,
    group: "Chat",
  },
  {
    value: "model",
    description: "Switch the model",
    icon: <CpuIcon />,
    group: "Chat",
    runs: true,
    args: [
      {
        name: "model",
        required: true,
        choices: [
          { value: "claude-opus-5-5" },
          { value: "claude-sonnet-5-5" },
          { value: "claude-haiku-5-5" },
        ],
      },
    ],
  },
]

const PROJECT_COMMANDS: ChatInputCommand[] = [
  { value: "release", description: "Cut a version" },
  { value: "rollback", description: "Return to the last good deploy" },
  { value: "seed", description: "Fill the database with demo data" },
]

export function ChatInputSlashCommands() {
  const [ran, setRan] = React.useState<string | null>(null)
  const attempts = React.useRef(0)

  // Stands in for a server: the first load fails, so Retry shows; later
  // ones answer after a moment.
  const searchProject = React.useCallback((query: string) => {
    attempts.current += 1
    const isFirst = attempts.current === 1
    return new Promise<ChatInputCommand[]>((resolve, reject) =>
      setTimeout(() => {
        if (isFirst) reject(new Error("Project commands are unavailable"))
        else
          resolve(
            PROJECT_COMMANDS.filter((command) =>
              command.value.includes(query.toLowerCase())
            )
          )
      }, 700)
    )
  }, [])

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-(--density-gap-12)">
      <ChatInput onSubmit={(text) => setRan(`Sent “${text}”`)}>
        <ChatInputTextarea mentions={["/"]} placeholder="Type / for commands" />
        <ChatInputFooter>
          <ChatInputActions>
            <ChatInputSubmit />
          </ChatInputActions>
        </ChatInputFooter>
        <ChatInputCommands
          commands={COMMANDS}
          recent={["deploy", "review"]}
          onSearch={searchProject}
          searchLabel="Project commands"
          onRun={(command, args) =>
            setRan(
              `Ran /${command.value}${Object.values(args)
                .filter(Boolean)
                .map((value) => ` ${value}`)
                .join("")}`
            )
          }
        />
      </ChatInput>
      <p role="status" className="min-h-5 type-sm text-muted-foreground">
        {ran}
      </p>
    </div>
  )
}
