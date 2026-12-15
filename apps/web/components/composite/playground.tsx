"use client"

import * as React from "react"
import Link from "next/link"
import {
  ArrowUpRightIcon,
  CheckIcon,
  ChevronDownIcon,
  CodeIcon,
  CopyIcon,
  RotateCcwIcon,
} from "@fabricator-ui/icons"
import { cn } from "cn"

import {
  getCompositeSource,
  getCompositeTitle,
  getCompositePath,
  getDrawerSource,
  type CompositeId,
  type LessonValues,
} from "@/lib/composite"
import { lessons, drawerSteps, type DrawerStep } from "@/lib/composite-lessons"
import { copyToClipboardWithMeta } from "@/components/copy-button"
import { Button } from "@/styles/base-fabricator/ui/button"
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/styles/base-fabricator/ui/collapsible"
import {
  SyntaxHighlight,
  SyntaxHighlightContent,
} from "@/styles/base-fabricator/ui/syntax-highlight"
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/styles/base-fabricator/ui/tabs"

import { LessonControls } from "./lesson-controls"
import { demos, stages, originals } from "./previews"

const references: Record<DrawerStep, CompositeId> = {
  Surface: "surface",
  Content: "text",
  Float: "float",
  Fade: "fade",
  Resize: "resize",
  Motion: "motion",
}

export class PreviewBoundary extends React.Component<{
  children: React.ReactNode
}> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    if (this.state.failed)
      return (
        <div role="alert">
          Preview unavailable.{" "}
          <Button
            variant="outline"
            onClick={() => this.setState({ failed: false })}
          >
            Retry
          </Button>
        </div>
      )
    return this.props.children
  }
}

export function Source({
  code,
  id,
  step,
  parameter,
  example = false,
}: {
  code: string
  id: CompositeId
  step?: DrawerStep
  parameter?: string
  example?: boolean
}) {
  const filename = id + (example ? "-example.tsx" : ".tsx")
  const ref = React.useRef<HTMLPreElement>(null)
  const sourceId = React.useId()
  const [showImports, setShowImports] = React.useState(false)
  const [copy, setCopy] = React.useState<"idle" | "success" | "error">("idle")
  React.useEffect(() => {
    if (copy === "idle") return
    const timer = setTimeout(() => setCopy("idle"), 2500)
    return () => clearTimeout(timer)
  }, [copy])
  const needle =
    step === "Content" ? "<Scroll" : "<" + (step ?? getCompositeTitle(id))
  const lines = code.split("\n")
  const firstDeclaration = lines.findIndex((line) =>
    /^(export |function |const |type )/.test(line)
  )
  const offset = showImports || firstDeclaration < 0 ? 0 : firstDeclaration
  const target =
    step || (example && !showImports) ? needle : parameter && parameter + " = "
  const highlighted = target
    ? lines.findIndex((line) => line.includes(target)) + 1
    : 0
  React.useLayoutEffect(() => {
    const pre = ref.current
    if (!pre) return
    const line = pre.querySelector<HTMLElement>("[data-highlighted]")
    pre.scrollTop = line
      ? line.getBoundingClientRect().top -
        pre.getBoundingClientRect().top +
        pre.scrollTop -
        80
      : 0
  }, [highlighted, code])
  return (
    <SyntaxHighlight
      filename={filename}
      code={offset ? lines.slice(offset).join("\n") : code}
      className="min-w-0 rounded-none border-0 bg-transparent shadow-none"
    >
      <div className="flex h-12 items-center gap-1 ps-4 pe-2">
        <span
          className="me-auto truncate font-mono text-xs text-muted-foreground"
          title={filename}
        >
          {filename}
        </span>
        {firstDeclaration > 0 && (
          <Button
            variant="ghost"
            size="sm"
            className="shrink-0 max-sm:px-1"
            aria-label="Imports"
            aria-controls={sourceId}
            aria-expanded={showImports}
            onClick={() => {
              if (ref.current) ref.current.scrollTop = 0
              setShowImports(!showImports)
            }}
          >
            Imports{" "}
            <ChevronDownIcon
              className={showImports ? "rotate-180" : undefined}
            />
          </Button>
        )}
        <Button
          variant="ghost"
          size="sm"
          className="shrink-0 max-sm:px-1"
          onClick={async () =>
            setCopy((await copyToClipboardWithMeta(code)) ? "success" : "error")
          }
        >
          {copy === "success" ? <CheckIcon /> : <CopyIcon />}
          <span aria-live="polite">
            {copy === "error"
              ? "Select code to copy"
              : copy === "success"
                ? "Copied"
                : "Copy code"}
          </span>
        </Button>
      </div>
      <SyntaxHighlightContent
        id={sourceId}
        ref={ref}
        aria-label="Example source"
        startLine={offset + 1}
        highlightLines={highlighted ? [highlighted] : []}
        showLineNumbers
        wrap
        className={cn(
          "overscroll-contain text-[13px]",
          step ? "h-80 sm:h-96" : "h-72"
        )}
      />
    </SyntaxHighlight>
  )
}

type PlaygroundProps = {
  id: CompositeId
  source: string
  step?: DrawerStep
  example?: React.ReactNode
}

export function Playground({
  defaultCodeOpen = false,
  ...props
}: PlaygroundProps & { defaultCodeOpen?: boolean }) {
  // Moving to the next Drawer step resets the demo, but keeps the reader's code preference.
  const [codeOpen, setCodeOpen] = React.useState(defaultCodeOpen)
  return (
    <Collapsible
      open={codeOpen}
      onOpenChange={setCodeOpen}
      data-composite-lesson={props.example ? undefined : props.id}
      data-composite-recipe={props.example ? props.id : undefined}
      className="not-typeset my-4 min-w-0 overflow-hidden rounded-3xl bg-surface-2 text-foreground shadow-surface-2"
    >
      <PlaygroundLesson
        key={props.step ?? props.id}
        {...props}
        codeOpen={codeOpen}
      />
    </Collapsible>
  )
}

function PlaygroundLesson({
  id,
  source,
  step,
  example,
  codeOpen,
}: PlaygroundProps & { codeOpen: boolean }) {
  const [values, setValues] = React.useState<LessonValues>({})
  const [parameter, setParameter] = React.useState<string>()
  const [version, setVersion] = React.useState(0)
  const [original, setOriginal] = React.useState(false)
  const controls =
    drawerSteps.find((item) => item.title === step)?.controls ??
    lessons[id].controls
  const Original = !step || step === "Motion" ? originals[id] : undefined
  const Demo = step ? stages[step] : demos[id]
  const code = getCompositeSource(
    id === "drawer" ? getDrawerSource(source, step) : source,
    values
  )
  function reset() {
    setValues({})
    setParameter(undefined)
    setOriginal(false)
    setVersion((v) => v + 1)
  }

  const toolbar = (
    <div className="flex min-h-12 items-center justify-between gap-2 px-3 pt-3">
      {Original ? (
        <TabsList aria-label="Preview version">
          <TabsTrigger value="composite">Composite</TabsTrigger>
          <TabsTrigger value="original">Original</TabsTrigger>
        </TabsList>
      ) : (
        <span className="ps-1 text-sm font-medium">
          {step ? "Drawer" : example ? "Example" : "Playground"}
        </span>
      )}
      <Button size="sm" variant="ghost" onClick={reset}>
        <RotateCcwIcon />
        <span className="max-[360px]:sr-only">Reset</span>
      </Button>
    </div>
  )
  const previewClass = cn(
    "relative isolate flex min-w-0 flex-none items-center justify-center overflow-auto",
    id === "drawer" ? "h-[22rem] p-2 sm:h-[26rem] sm:p-3" : "h-72 p-4",
    !example &&
      [
        "text",
        "group",
        "icon",
        "button",
        "input",
        "motion",
        "context-menu",
      ].includes(id) &&
      "h-44 sm:h-52",
    // Examples size to their content, so a small one keeps a small frame.
    example && "h-auto min-h-40 py-6"
  )
  const preview = (
    <PreviewBoundary key={version}>
      {example ?? <Demo {...values} />}
    </PreviewBoundary>
  )

  return (
    <>
      {Original ? (
        <Tabs
          className="min-w-0 gap-0"
          value={original ? "original" : "composite"}
          onValueChange={(next) => setOriginal(next === "original")}
        >
          {toolbar}
          <div data-composite-preview={id}>
            <TabsContent value="composite" className={previewClass} keepMounted>
              {preview}
            </TabsContent>
            <TabsContent value="original" className={previewClass}>
              <PreviewBoundary>
                <Original />
              </PreviewBoundary>
            </TabsContent>
          </div>
        </Tabs>
      ) : (
        <>
          {toolbar}
          <div data-composite-preview={id} className={previewClass}>
            {preview}
          </div>
        </>
      )}
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 px-4 pb-4 text-sm">
        {original ? (
          <span className="text-muted-foreground">
            Code shows the Composite version.
          </span>
        ) : example ? null : (
          <LessonControls
            options={controls}
            values={values}
            onChange={(next) => {
              setParameter(
                Object.keys(next).find((key) => next[key] !== values[key])
              )
              setValues(next)
            }}
          />
        )}
        <div className="ms-auto flex items-center gap-2">
          {step && (
            <Button
              size="sm"
              variant="ghost"
              nativeButton={false}
              render={<Link href={getCompositePath(references[step])} />}
            >
              Read the docs <ArrowUpRightIcon />
            </Button>
          )}
          <CollapsibleTrigger render={<Button variant="outline" size="sm" />}>
            <CodeIcon />
            {codeOpen ? "Hide code" : "View code"}
          </CollapsibleTrigger>
        </div>
      </div>
      <CollapsibleContent hiddenUntilFound={false} className="bg-background">
        <Source
          code={code}
          id={id}
          step={step}
          parameter={parameter}
          example={Boolean(example)}
        />
      </CollapsibleContent>
    </>
  )
}
