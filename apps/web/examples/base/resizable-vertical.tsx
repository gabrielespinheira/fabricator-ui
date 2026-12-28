import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from "@/styles/base-fabricator/ui/resizable"

export function ResizableVertical() {
  return (
    <ResizablePanelGroup
      orientation="vertical"
      className="h-60 max-w-md rounded-(--radius-surface) bg-card shadow-surface-2"
    >
      <ResizablePanel
        defaultSize="60%"
        minSize="20%"
        className="flex items-center justify-center p-4 type-base font-medium"
      >
        Q3 invoice
      </ResizablePanel>
      <ResizableHandle withHandle />
      <ResizablePanel
        defaultSize="40%"
        minSize="20%"
        className="flex items-center justify-center p-4 type-base font-medium"
      >
        Reply
      </ResizablePanel>
    </ResizablePanelGroup>
  )
}
