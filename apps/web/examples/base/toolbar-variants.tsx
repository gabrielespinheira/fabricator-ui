import {
  ArrowUpIcon,
  MessageCirclePlusIcon,
  PencilIcon,
  ReplyIcon,
  ShareIcon,
} from "@fabricator-ui/icons"

import {
  Card,
  CardAction,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/styles/base-fabricator/ui/card"
import {
  Toolbar,
  ToolbarButton,
  ToolbarInput,
  ToolbarSeparator,
} from "@/styles/base-fabricator/ui/toolbar"

export function ToolbarVariants() {
  return (
    <div className="flex w-full max-w-sm flex-col items-center gap-(--density-gap-24)">
      <Toolbar aria-label="Selection">
        <ToolbarButton>
          <PencilIcon data-icon="inline-start" />
          Edit
        </ToolbarButton>
        <ToolbarSeparator />
        <ToolbarButton>
          <MessageCirclePlusIcon data-icon="inline-start" />
          Comment
        </ToolbarButton>
      </Toolbar>
      <Card size="sm" className="w-full">
        <CardHeader>
          <CardTitle>Launch notes</CardTitle>
          <CardDescription>Edited by Gabs 2 hours ago</CardDescription>
          <CardAction>
            <Toolbar variant="ghost" size="sm" aria-label="Launch notes">
              <ToolbarButton size="icon" aria-label="Edit">
                <PencilIcon />
              </ToolbarButton>
              <ToolbarButton size="icon" aria-label="Share">
                <ShareIcon />
              </ToolbarButton>
            </Toolbar>
          </CardAction>
        </CardHeader>
      </Card>
      <div className="flex w-full items-center gap-(--density-gap-8)">
        <Toolbar
          variant="inverted"
          aria-label="New comment"
          className="min-w-0 flex-1"
        >
          <ToolbarInput aria-label="Comment" placeholder="Add a comment" />
          <ToolbarButton size="icon" aria-label="Send comment">
            <ArrowUpIcon />
          </ToolbarButton>
        </Toolbar>
        <Toolbar variant="inverted" aria-label="Thread">
          <ToolbarButton>
            Reply
            <ReplyIcon data-icon="inline-end" />
          </ToolbarButton>
        </Toolbar>
      </div>
    </div>
  )
}
