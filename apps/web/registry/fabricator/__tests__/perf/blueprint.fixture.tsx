import * as React from "react"

import {
  Blueprint,
  BlueprintGroup,
} from "@/registry/bases/__base__/ui/blueprint"
import { Button } from "@/registry/bases/__base__/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/registry/bases/__base__/ui/card"
import { Input } from "@/registry/bases/__base__/ui/input"
import { Skeleton } from "@/registry/bases/__base__/ui/skeleton"

import { mountFixture } from "./mount"

const FEATURES = [
  "Realtime sync",
  "Roles",
  "Audit log",
  "Alerts",
  "Insights",
  "Integrations",
]

function Icon() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="size-4"
      fill="none"
      stroke="currentColor"
    >
      <path d="M4 12h16M12 4v16" />
      <circle cx="12" cy="12" r="8" />
    </svg>
  )
}

function InviteCard() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Invite your team</CardTitle>
        <CardDescription>
          They get access to every project in this workspace.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-2">
        <Input placeholder="name@company.com" />
      </CardContent>
      <CardFooter className="justify-end gap-2">
        <Button variant="ghost">Cancel</Button>
        <Button>Send invite</Button>
      </CardFooter>
    </Card>
  )
}

// A card that loads: what is known stays real, and the content area waits
// in a box of its own height.
function LoadingCard() {
  const [isLoading, setIsLoading] = React.useState(true)
  React.useEffect(() => {
    window.__perf.finishLoading = () => setIsLoading(false)
  }, [])
  return (
    <div className="flex flex-col gap-4">
      <Blueprint trigger="mount" loading={isLoading} className="w-96">
        <Card>
          <CardHeader>
            <CardTitle>Q4 launch</CardTitle>
            <CardDescription>Website, docs and the new CLI.</CardDescription>
          </CardHeader>
          <CardContent className="h-16">
            {isLoading ? (
              <Skeleton className="size-full" />
            ) : (
              <div className="grid h-full grid-cols-3 gap-3">
                <p>128</p>
                <p>86</p>
                <p>Dec 12</p>
              </div>
            )}
          </CardContent>
          <CardFooter className="justify-end">
            <Button disabled={isLoading}>Open</Button>
          </CardFooter>
        </Card>
      </Blueprint>
      {/* What a shift would move: the next thing on the page. */}
      <p data-after="" className="w-96 text-sm">
        The rest of the page, below the card.
      </p>
    </div>
  )
}

mountFixture({
  // A landing section: four tiles, a form card and a feature grid, one group.
  set: () => (
    <BlueprintGroup trigger="mount" className="flex w-[960px] flex-col gap-8">
      <div className="grid grid-cols-4 gap-6">
        {[0, 1, 2, 3].map((tile) => (
          <Blueprint key={tile}>
            <div className="grid aspect-square place-items-center rounded-2xl bg-muted">
              <Icon />
            </div>
          </Blueprint>
        ))}
      </div>
      <Blueprint className="w-96">
        <InviteCard />
      </Blueprint>
      <div className="grid grid-cols-3 gap-6">
        {FEATURES.map((title) => (
          <Blueprint key={title}>
            <div className="flex flex-col gap-3 rounded-xl border p-4">
              <Icon />
              <p className="text-sm font-medium">{title}</p>
              <p className="text-sm">Every edit lands everywhere.</p>
            </div>
          </Blueprint>
        ))}
      </div>
      <p data-after="">The rest of the page.</p>
    </BlueprintGroup>
  ),
  loading: LoadingCard,
})
