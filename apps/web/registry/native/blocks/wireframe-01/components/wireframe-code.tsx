import * as React from "react"

import { WireframeSheet } from "@/registry/native/blocks/wireframe-01/components/wireframe-sheet"
import { SheetSurfaceScrollView } from "@/registry/native/lib/sheet-surface"
import { Button } from "@/registry/native/ui/button"
import { type CanvasController } from "@/registry/native/ui/canvas"
import {
  type CanvasExport,
  exportCanvas,
  saveCanvasFile,
} from "@/registry/native/ui/canvas-export"
import {
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/registry/native/ui/sheet"
import {
  SyntaxHighlight,
  SyntaxHighlightContent,
  SyntaxHighlightCopy,
  SyntaxHighlightHeader,
  SyntaxHighlightIcon,
  SyntaxHighlightTitle,
} from "@/registry/native/ui/syntax-highlight"
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/registry/native/ui/tabs"

/** What each form of the code is, by the id of its format. */
const FORMS = [
  { id: "jsx", label: "React" },
  { id: "html", label: "HTML" },
]

/** Every screen as code, in each form, while the sheet is open. */
function useCode(canvas: CanvasController, name: string, isOpen: boolean) {
  const [files, setFiles] = React.useState<Record<string, CanvasExport>>({})
  React.useEffect(() => {
    if (!isOpen) return
    let isCurrent = true
    void Promise.all(
      FORMS.map(async ({ id }) => [
        id,
        await exportCanvas(canvas, { format: id, title: name }),
      ])
    ).then((entries) => {
      if (isCurrent) setFiles(Object.fromEntries(entries))
    })
    return () => {
      isCurrent = false
    }
  }, [canvas, isOpen, name])
  return files
}

/** The screens as React components and as a page of HTML, to copy or share. */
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
  const [form, setForm] = React.useState("jsx")
  return (
    <WireframeSheet isOpen={isOpen} onOpenChange={onOpenChange}>
      <SheetHeader>
        <SheetTitle>Code</SheetTitle>
        <SheetDescription>
          Every screen as real components, with the links between them.
        </SheetDescription>
      </SheetHeader>
      <Tabs
        value={form}
        onValueChange={setForm}
        className="min-h-0 flex-1 px-(--density-16)"
      >
        <TabsList className="shrink-0 self-start">
          {FORMS.map(({ id, label }) => (
            <TabsTrigger key={id} value={id}>
              {label}
            </TabsTrigger>
          ))}
        </TabsList>
        {FORMS.map(({ id }) => (
          <TabsContent key={id} value={id} className="min-h-0 flex-1">
            <CodeFile file={files[id]} />
          </TabsContent>
        ))}
      </Tabs>
    </WireframeSheet>
  )
}

function CodeFile({ file }: { file?: CanvasExport }) {
  if (!file || typeof file.content !== "string") return null
  return (
    <SheetSurfaceScrollView className="min-h-0 flex-1">
      <SyntaxHighlight code={file.content} filename={file.fileName}>
        <SyntaxHighlightHeader>
          <SyntaxHighlightIcon />
          <SyntaxHighlightTitle className="min-w-0 flex-1" />
          <Button
            variant="ghost"
            size="sm"
            onPress={() => void saveCanvasFile(file)}
          >
            Share
          </Button>
          <SyntaxHighlightCopy />
        </SyntaxHighlightHeader>
        <SyntaxHighlightContent accessibilityLabel={file.fileName} />
      </SyntaxHighlight>
    </SheetSurfaceScrollView>
  )
}
