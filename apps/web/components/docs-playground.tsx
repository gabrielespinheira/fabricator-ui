"use client"

import * as React from "react"
import { cn } from "cn"

import { useConfig } from "@/hooks/use-config"
import { CopyButton } from "@/components/copy-button"
import { DirectionProvider } from "@/registry/bases/base/ui/direction"
import { Button } from "@/styles/base-fabricator/ui/button"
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
import { PlaygroundControls } from "@/app/(app)/components/_components/playground-controls"
import { loadPlaygrounds } from "@/app/(app)/components/_components/playgrounds-loader"
import {
  getDefaultValues,
  type Playground,
  type PlaygroundValue,
  type PlaygroundValues,
} from "@/app/(app)/components/_lib/playground"

/**
 * A docs page's first example, for a component the gallery has a playground
 * for: the live component, its props to change under it, and the code for
 * what's shown, followed by the page's own demo in a real scenario. The
 * playgrounds load on the server too, so the page arrives drawn and hydrates
 * in place. Until then an empty frame holds its room above the demo; if one
 * can't render, only the demo shows.
 */
export function DocsPlayground({
  slug,
  controlCount,
  fallback,
}: {
  slug: string
  /** How many rows of controls to hold a place for. */
  controlCount: number
  fallback: React.ReactNode
}) {
  return (
    <React.Suspense
      fallback={
        <>
          <PlaygroundPlace controlCount={controlCount} />
          {fallback}
        </>
      }
    >
      <PlaygroundBoundary fallback={fallback}>
        <DocsPlaygroundBody slug={slug} fallback={fallback} />
      </PlaygroundBoundary>
    </React.Suspense>
  )
}

/**
 * The playground's frame before it arrives: its bar, the least its example
 * takes and a row per control, two to a row from tablets up, so the page
 * below keeps its place.
 */
function PlaygroundPlace({ controlCount }: { controlCount: number }) {
  return (
    <div
      aria-hidden
      className="mt-4 mb-12 h-[calc(363px+var(--rows)*40px)] rounded-xl border sm:h-[calc(363px+var(--paired-rows)*40px)]"
      style={
        {
          "--rows": controlCount,
          "--paired-rows": Math.ceil(controlCount / 2),
        } as React.CSSProperties
      }
    />
  )
}

function DocsPlaygroundBody({
  slug,
  fallback,
}: {
  slug: string
  fallback: React.ReactNode
}) {
  const { PLAYGROUNDS, getPlaygroundCode } = React.use(loadPlaygrounds())
  const playground = PLAYGROUNDS[slug]
  const defaults = React.useMemo(
    () => (playground ? getDefaultValues(playground.controls) : {}),
    [playground]
  )
  const [values, setValues] = React.useState<PlaygroundValues>(defaults)
  const [view, setView] = React.useState<string>("preview")
  const [config] = useConfig()
  const distribution = config.distribution ?? "package"
  const changeValue = React.useCallback(
    (name: string, value: PlaygroundValue) =>
      setValues((current) => ({ ...current, [name]: value })),
    []
  )
  if (!playground) return fallback

  const isChanged = Object.entries(defaults).some(
    ([name, value]) => values[name] !== value
  )
  const { file } = getPlaygroundCode(slug, playground, values, distribution)

  return (
    <>
      <div
        data-slot="component-preview"
        data-playground=""
        data-not-typeset
        className="group relative mt-4 mb-12 flex flex-col overflow-hidden rounded-xl border text-foreground"
      >
        <Tabs
          value={view}
          onValueChange={(next) => setView(String(next))}
          className="gap-0"
        >
          <div className="flex h-14 shrink-0 items-center gap-2 border-b px-3">
            <TabsList aria-label="View">
              <TabsTrigger value="preview">Preview</TabsTrigger>
              <TabsTrigger value="code">Code</TabsTrigger>
            </TabsList>
            {isChanged ? (
              <Button
                variant="ghost"
                size="sm"
                className="ms-auto text-muted-foreground"
                onClick={() => setValues(defaults)}
              >
                Reset
              </Button>
            ) : null}
            {view === "code" ? (
              <CopyButton
                value={file}
                className={cn("static bg-transparent", !isChanged && "ms-auto")}
              />
            ) : null}
          </div>
          <TabsContent value="preview">
            <DirectionProvider direction="ltr">
              <div
                data-slot="preview"
                dir="ltr"
                className="preview relative flex min-h-72 w-full items-center justify-center p-6 sm:p-10"
              >
                <PlaygroundPreview playground={playground} values={values} />
              </div>
            </DirectionProvider>
            <div
              role="group"
              aria-label="Props"
              className="border-t px-5 py-2 [&>div]:grid [&>div]:gap-x-10 sm:[&>div]:grid-cols-2"
            >
              <PlaygroundControls
                controls={playground.controls}
                values={values}
                onValueChange={changeValue}
              />
            </div>
          </TabsContent>
          <TabsContent value="code">
            <PlaygroundCode file={file} />
          </TabsContent>
        </Tabs>
      </div>
      {/* The page's own demo follows: the component in a real scenario. */}
      {fallback}
    </>
  )
}

function PlaygroundPreview({
  playground,
  values,
}: {
  playground: Playground
  values: PlaygroundValues
}) {
  const example = playground.render(values)
  return playground.stage ? playground.stage(example, values) : example
}

function PlaygroundCode({ file }: { file: string }) {
  return (
    <SyntaxHighlight
      code={file}
      language="tsx"
      className="rounded-none bg-transparent shadow-none ring-0"
    >
      <SyntaxHighlightContent
        showLineNumbers
        aria-label="Example code"
        className="max-h-[26rem] overflow-auto py-4"
      />
    </SyntaxHighlight>
  )
}

/** A playground that can't render falls back to the page's own demo. */
class PlaygroundBoundary extends React.Component<
  { fallback: React.ReactNode; children: React.ReactNode },
  { hasFailed: boolean }
> {
  state = { hasFailed: false }

  static getDerivedStateFromError() {
    return { hasFailed: true }
  }

  render() {
    return this.state.hasFailed ? this.props.fallback : this.props.children
  }
}
