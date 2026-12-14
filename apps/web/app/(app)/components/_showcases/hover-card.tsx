import { Avatar, AvatarFallback } from "@/styles/base-fabricator/ui/avatar"
import { Button } from "@/styles/base-fabricator/ui/button"
import {
  HoverCard,
  HoverCardContent,
  HoverCardTrigger,
} from "@/styles/base-fabricator/ui/hover-card"

// A mention in a line of activity: pointing at the name shows who it is.
export function HoverCardShowcase() {
  return (
    <div className="flex max-w-xs items-start gap-3 text-sm">
      <Avatar size="sm">
        <AvatarFallback>MC</AvatarFallback>
      </Avatar>
      <p className="leading-relaxed text-muted-foreground">
        <HoverCard>
          <HoverCardTrigger
            delay={10}
            closeDelay={100}
            render={
              <Button variant="link" className="h-auto p-0 font-medium" />
            }
          >
            Maya Collins
          </HoverCardTrigger>
          <HoverCardContent className="flex w-72 gap-3">
            <Avatar size="lg">
              <AvatarFallback>MC</AvatarFallback>
            </Avatar>
            <div className="flex min-w-0 flex-col gap-1">
              <div className="flex flex-col">
                <span className="font-medium">Maya Collins</span>
                <span className="text-muted-foreground">
                  Design engineer, Lisbon
                </span>
              </div>
              <p>Owns the checkout and the design system’s motion.</p>
              <span className="text-xs text-muted-foreground">
                128 reviews · Joined March 2024
              </span>
            </div>
          </HoverCardContent>
        </HoverCard>{" "}
        approved the checkout redesign and merged it into main.
        <span className="mt-1 block text-xs">2 hours ago</span>
      </p>
    </div>
  )
}
