"use client"

import {
  type ChainChanges,
  getChainDiffLines,
} from "@/registry/bases/__base__/lib/chain-of-thought-model"
import { FileDiff } from "@/registry/bases/__base__/ui/file-diff"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/registry/bases/__base__/ui/sheet"

// What a reply changed, file by file, from the Review button at its end.

export function AgentReview({
  changes,
  isOpen,
  onOpenChange,
}: {
  changes: ChainChanges
  isOpen: boolean
  onOpenChange: (isOpen: boolean) => void
}) {
  const count = changes.files.length
  return (
    <Sheet open={isOpen} onOpenChange={onOpenChange}>
      <SheetContent className="data-[side=right]:sm:max-w-2xl">
        <SheetHeader>
          <SheetTitle>
            {count} {count === 1 ? "file" : "files"} changed
          </SheetTitle>
          <SheetDescription>
            {changes.added} lines added, {changes.removed} removed
          </SheetDescription>
        </SheetHeader>
        <div className="flex min-h-0 flex-1 flex-col gap-(--density-gap-12) overflow-y-auto px-(--density-16) pb-(--density-16)">
          {changes.files.flatMap((file) =>
            file.diffs.map((diff, index) => (
              <FileDiff
                key={`${file.path}:${index}`}
                path={diff.path}
                lines={getChainDiffLines(diff)}
                change={diff.oldText === undefined ? "added" : "modified"}
              />
            ))
          )}
        </div>
      </SheetContent>
    </Sheet>
  )
}
