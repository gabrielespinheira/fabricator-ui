// What a reply changed, file by file, from the Review button at its end. It
// slides in from the side as on the website; a phone gives it the screen.
import {
  type ChainChanges,
  getChainDiffLines,
} from "@/registry/bases/__base__/lib/chain-of-thought-model"
import { SheetSurfaceScrollView } from "@/registry/native/lib/sheet-surface"
import { FileDiff } from "@/registry/native/ui/file-diff"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/registry/native/ui/sheet"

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
      {/* The side's own `w-3/4` outranks a bare `w-full` here. */}
      <SheetContent className="data-[side=right]:w-full data-[side=right]:sm:max-w-2xl">
        <SheetHeader>
          <SheetTitle>
            {`${count} ${count === 1 ? "file" : "files"} changed`}
          </SheetTitle>
          <SheetDescription>
            {`${changes.added} lines added, ${changes.removed} removed`}
          </SheetDescription>
        </SheetHeader>
        <SheetSurfaceScrollView
          className="min-h-0 flex-1"
          contentContainerClassName="gap-(--density-gap-12) px-(--density-16) pb-safe-or-4"
        >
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
        </SheetSurfaceScrollView>
      </SheetContent>
    </Sheet>
  )
}
