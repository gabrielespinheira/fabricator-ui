import Link from "next/link"
import { BotIcon, FileTextIcon, PlugIcon } from "@fabricator-ui/icons"

import { siteConfig } from "@/lib/config"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/styles/base-fabricator/ui/card"
import { CopyCommand } from "@/app/(app)/blocks/_components/copy-command"

type AgentTool = {
  title: string
  description: string
  icon: typeof PlugIcon
  action: { command: string } | { href: string; label: string }
}

const AGENT_TOOLS: AgentTool[] = [
  {
    title: "MCP server",
    description:
      "Your assistant browses, searches and installs components from the registry.",
    icon: PlugIcon,
    action: { command: "mcp init --client claude" },
  },
  {
    title: "Agent skill",
    description:
      "Teaches your assistant to design screens and compose the components.",
    icon: BotIcon,
    action: { href: "/docs/skills", label: "Read the skill docs" },
  },
  {
    title: "DESIGN.md",
    description:
      "The design guide, in a file your agent reads: layout, states, patterns.",
    icon: FileTextIcon,
    action: {
      href: `${siteConfig.links.github}/blob/main/DESIGN.md`,
      label: "Read DESIGN.md",
    },
  },
]

export function AgentCards() {
  return (
    <div className="grid gap-4 md:grid-cols-3">
      {AGENT_TOOLS.map(({ title, description, icon: Icon, action }) => (
        <Card key={title}>
          <CardHeader>
            <span className="mb-2 flex size-9 items-center justify-center rounded-lg bg-active text-foreground [&_svg]:size-[18px]">
              <Icon aria-hidden="true" />
            </span>
            <CardTitle>{title}</CardTitle>
            <CardDescription>{description}</CardDescription>
          </CardHeader>
          <CardContent className="mt-auto min-w-0">
            {"command" in action ? (
              <CopyCommand args={action.command} className="w-full" />
            ) : (
              <Link
                href={action.href}
                className="flex h-(--density-36) items-center text-[13px] font-medium text-foreground underline-offset-4 hover:underline"
              >
                {action.label}
              </Link>
            )}
          </CardContent>
        </Card>
      ))}
    </div>
  )
}
