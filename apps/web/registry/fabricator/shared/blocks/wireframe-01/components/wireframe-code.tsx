"use client"

import * as React from "react"

import { Button } from "@/registry/bases/__base__/ui/button"
import { type CanvasController } from "@/registry/bases/__base__/ui/canvas"
import {
  exportCanvas,
  saveCanvasFile,
} from "@/registry/bases/__base__/ui/canvas-export"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/registry/bases/__base__/ui/dialog"
import {
  SyntaxHighlight,
  SyntaxHighlightContent,
  SyntaxHighlightCopy,
  SyntaxHighlightHeader,
  SyntaxHighlightIcon,
  SyntaxHighlightTitle,
} from "@/registry/bases/__base__/ui/syntax-highlight"
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/registry/bases/__base__/ui/tabs"

type WireframeFile = Awaited<ReturnType<typeof exportCanvas>>

/** What each form of the code is, by the id of its format. */
const FORMS = [
  { id: "jsx", label: "React" },
  { id: "html", label: "HTML" },
]

/** Every screen as code, in each form, while the dialog is open. */
function useCode(canvas: CanvasController, name: string, isOpen: boolean) {
  const [files, setFiles] = React.useState<Record<string, WireframeFile>>({})
  React.useEffect(() => {
    if (!isOpen) return
    let isCurrent = true
    void Promise.all(
      FORMS.map(
        async ({ id }) =>
          [id, await exportCanvas(canvas, { format: id, title: name })] as const
      )
    ).then((results) => {
      if (isCurrent) setFiles(Object.fromEntries(results))
    })
    return () => {
      isCurrent = false
    }
  }, [canvas, isOpen, name])
  return files
}

/** The screens as React components and as a page of HTML, to copy or save. */
export function WireframeCode({
  canvas,
  name,
  isOpen,
  onOpenChange,
}: {
  canvas: CanvasController
  name: string
  isOpen: boolean
  onOpenChange: (isOpen: boolean) => void
}) {
  const files = useCode(canvas, name, isOpen)
  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="flex h-[min(calc(100dvh-var(--density-32)),45rem)]! flex-col sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>Code</DialogTitle>
          <DialogDescription>
            Every screen as real components, with the links between them.
          </DialogDescription>
        </DialogHeader>
        <Tabs defaultValue="jsx" className="min-h-0 flex-1">
          <TabsList className="shrink-0">
            {FORMS.map(({ id, label }) => (
              <TabsTrigger key={id} value={id}>
                {label}
              </TabsTrigger>
            ))}
          </TabsList>
          {FORMS.map(({ id }) => (
            <TabsContent key={id} value={id} className="flex min-h-0 flex-col">
              <CodeFile file={files[id]} />
            </TabsContent>
          ))}
        </Tabs>
      </DialogContent>
    </Dialog>
  )
}

function CodeFile({ file }: { file?: WireframeFile }) {
  if (!file || typeof file.content !== "string") return null
  return (
    <SyntaxHighlight
      code={file.content}
      filename={file.fileName}
      className="flex min-h-0 flex-1 flex-col"
    >
      <SyntaxHighlightHeader>
        <SyntaxHighlightIcon />
        <SyntaxHighlightTitle />
        <Button
          variant="ghost"
          size="sm"
          className="ms-auto"
          onClick={() => saveCanvasFile(file)}
        >
          Save
        </Button>
        <SyntaxHighlightCopy />
      </SyntaxHighlightHeader>
      <SyntaxHighlightContent
        aria-label={file.fileName}
        className="min-h-0 flex-1 overflow-auto"
      />
    </SyntaxHighlight>
  )
}
