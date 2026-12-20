"use client"

import * as React from "react"
import Link from "next/link"
import {
  ArrowLeftIcon,
  ArrowUpRightIcon,
  CheckIcon,
  CopyIcon,
  LinkIcon,
  RotateCcwIcon,
} from "@fabricator-ui/icons"

import { siteConfig } from "@/lib/config"
import { cn } from "@/lib/utils"
import { useConfig } from "@/hooks/use-config"
import { useCopyToClipboard } from "@/hooks/use-copy-to-clipboard"
import { Segmented } from "@/components/fabricator/site-settings"
import { Button } from "@/styles/base-fabricator/ui/button"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/styles/base-fabricator/ui/dialog"
import { Skeleton } from "@/styles/base-fabricator/ui/skeleton"
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/styles/base-fabricator/ui/tabs"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/styles/base-fabricator/ui/tooltip"
import { type GalleryItem } from "@/app/(app)/(root)/_components/gallery"

import {
  getComponentImport,
  getExampleJsx,
  getInstallCommand,
  toDistribution,
} from "../_lib/example-code"
import { getComponentHref } from "../_lib/gallery"
import {
  getDefaultValues,
  type Distribution,
  type Playground,
  type PlaygroundValue,
  type PlaygroundValues,
} from "../_lib/playground"
import {
  CodeError,
  CodeLoading,
  CodeView,
  useExampleSource,
} from "./component-code"
import { ComponentDemo } from "./component-demo"
import { PlaygroundControls } from "./playground-controls"
import { loadPlaygrounds } from "./playgrounds-loader"

type View = "preview" | "code"

function isView(value: unknown): value is View {
  return value === "preview" || value === "code"
}

const DISTRIBUTION_OPTIONS = [
  { value: "package", label: "Package" },
  { value: "source", label: "Copy-in" },
] as const

/**
 * One component, opened from its card: a stage with Preview and Code, and
 * beside it what it is, its props and how to add it. Keeps the last
 * component while the dialog closes, so it fades out whole.
 */
export function ComponentDialog({
  item,
  description,
  onClose,
}: {
  item: GalleryItem | null
  description: string | undefined
  onClose: () => void
}) {
  const [shownItem, setShownItem] = React.useState(item)
  const [shownDescription, setShownDescription] = React.useState(description)
  if (item && item !== shownItem) {
    setShownItem(item)
    setShownDescription(description)
  }

  return (
    <Dialog
      open={item !== null}
      onOpenChange={(isOpen) => {
        if (!isOpen) onClose()
      }}
    >
      <DialogContent
        showCloseButton={false}
        className="max-h-[calc(100dvh-1rem)] grid-cols-[minmax(0,1fr)] gap-2 overflow-y-auto overscroll-contain rounded-[28px] bg-surface-2 p-2 sm:max-h-[calc(100dvh-2rem)] sm:max-w-[min(1240px,calc(100%-2rem))] lg:overflow-hidden"
      >
        {shownItem ? (
          <LoadBoundary key={shownItem.slug} title={shownItem.title}>
            <React.Suspense
              fallback={<ComponentDialogLoading title={shownItem.title} />}
            >
              <ComponentDialogBody
                item={shownItem}
                description={shownDescription}
              />
            </React.Suspense>
          </LoadBoundary>
        ) : null}
      </DialogContent>
    </Dialog>
  )
}

type ExampleCode =
  | { status: "loading" | "error"; retry: () => void }
  | {
      status: "ready"
      /** The whole file. */
      file: string
      /** Its JSX alone, or the file when it has no JSX to take out. */
      jsx: string
      /** The line that imports the component. */
      importLine: string | undefined
    }

type GetPlaygroundCode = Awaited<
  ReturnType<typeof loadPlaygrounds>
>["getPlaygroundCode"]

/** The code for what the stage shows, at the reader's distribution. */
function useExampleCode(
  slug: string,
  playground: Playground | undefined,
  values: PlaygroundValues,
  distribution: Distribution,
  getPlaygroundCode: GetPlaygroundCode
): ExampleCode {
  const source = useExampleSource(slug, !playground)
  return React.useMemo(() => {
    if (playground) {
      const { file, jsx } = getPlaygroundCode(
        slug,
        playground,
        values,
        distribution
      )
      return {
        status: "ready",
        file,
        jsx,
        importLine: getComponentImport(file, slug),
      }
    }
    if (source.status !== "ready") {
      return { status: source.status, retry: source.retry }
    }
    const file = toDistribution(source.code, distribution)
    return {
      status: "ready",
      file,
      jsx: getExampleJsx(file) ?? file,
      importLine: getComponentImport(file, slug),
    }
  }, [slug, playground, values, distribution, source, getPlaygroundCode])
}

function ComponentDialogBody({
  item,
  description,
}: {
  item: GalleryItem
  description: string | undefined
}) {
  const { PLAYGROUNDS, getPlaygroundCode } = React.use(loadPlaygrounds())
  const playground = PLAYGROUNDS[item.slug]
  const [view, setView] = React.useState<View>("preview")
  const defaults = React.useMemo(
    () => (playground ? getDefaultValues(playground.controls) : {}),
    [playground]
  )
  const [values, setValues] = React.useState<PlaygroundValues>(defaults)
  const [run, setRun] = React.useState(0)
  const [config, setConfig] = useConfig()
  const distribution = config.distribution ?? "package"
  const code = useExampleCode(
    item.slug,
    playground,
    values,
    distribution,
    getPlaygroundCode
  )
  const docsHref = `/docs/components/${item.slug}`
  const isChanged = Object.entries(defaults).some(
    ([name, value]) => values[name] !== value
  )
  const changeValue = React.useCallback(
    (name: string, value: PlaygroundValue) =>
      setValues((current) => ({ ...current, [name]: value })),
    []
  )

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-2 lg:h-[min(720px,calc(100dvh-4rem))] lg:grid-cols-[minmax(0,1fr)_340px]">
      <Tabs
        value={view}
        onValueChange={(next) => {
          if (isView(next)) setView(next)
        }}
        className="relative isolate min-h-[min(440px,60dvh)] gap-0 overflow-hidden rounded-[22px] bg-background shadow-surface-1 lg:min-h-0"
      >
        <div className="pointer-events-none absolute inset-x-0 top-0 z-10 grid grid-cols-[1fr_auto_1fr] items-center p-3 *:pointer-events-auto">
          <DialogClose
            render={
              <Button
                variant="ghost"
                size="icon-sm"
                className="justify-self-start rounded-full"
              />
            }
          >
            <ArrowLeftIcon />
            <span className="sr-only">Back to components</span>
          </DialogClose>
          <TabsList aria-label="View">
            <TabsTrigger value="preview">Preview</TabsTrigger>
            <TabsTrigger value="code">Code</TabsTrigger>
          </TabsList>
          {view === "code" && code.status === "ready" ? (
            <IconAction
              label="Copy file"
              copiedLabel="File copied"
              value={code.file}
              className="justify-self-end"
            />
          ) : (
            <span aria-hidden />
          )}
        </div>
        <TabsContent
          value="preview"
          className="flex min-h-0 flex-1 items-center-safe justify-center overflow-auto px-6 pt-20 pb-16"
        >
          <div
            key={run}
            className="flex w-full max-w-full min-w-0 items-center justify-center"
          >
            {playground ? (
              <PreviewBoundary>
                <PlaygroundPreview playground={playground} values={values} />
              </PreviewBoundary>
            ) : (
              <ComponentDemo item={item} isEager />
            )}
          </div>
        </TabsContent>
        <TabsContent
          value="code"
          className="flex min-h-0 flex-1 flex-col overflow-hidden"
        >
          {code.status === "ready" ? (
            <CodeView code={code.file} />
          ) : code.status === "error" ? (
            <CodeError docsHref={docsHref} onRetry={code.retry} />
          ) : (
            <CodeLoading />
          )}
        </TabsContent>
      </Tabs>
      <aside className="flex min-h-0 flex-col rounded-[22px] bg-background shadow-surface-1">
        <header className="flex items-start gap-3 p-5 pb-4">
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <DialogTitle className="text-[17px] font-medium">
              {item.title}
            </DialogTitle>
            <DialogDescription className="text-[13px] leading-snug text-muted-foreground">
              {description ?? `${item.title}, a Fabricator UI component.`}
            </DialogDescription>
          </div>
          <div className="-me-1.5 -mt-1 flex shrink-0 items-center">
            <IconAction label="Replay" onClick={() => setRun(run + 1)}>
              <RotateCcwIcon />
            </IconAction>
            <IconAction
              label="Copy link"
              copiedLabel="Link copied"
              value={`${siteConfig.url}${getComponentHref(item.slug)}`}
              icon={<LinkIcon />}
            />
            <Tooltip>
              <TooltipTrigger
                render={
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    nativeButton={false}
                    render={<Link href={docsHref} />}
                  />
                }
              >
                <ArrowUpRightIcon />
                <span className="sr-only">Open the docs</span>
              </TooltipTrigger>
              <TooltipContent>Open the docs</TooltipContent>
            </Tooltip>
          </div>
        </header>
        <div className="flex min-h-0 flex-1 scroll-fade-y flex-col overflow-y-auto overscroll-contain px-5">
          {playground ? (
            <section aria-labelledby="playground-props" className="pb-3">
              <div className="flex h-8 items-center justify-between">
                <h3
                  id="playground-props"
                  className="text-[13px] font-medium text-foreground"
                >
                  Props
                </h3>
                {isChanged ? (
                  <Button
                    variant="ghost"
                    size="xs"
                    className="-me-2 text-muted-foreground"
                    onClick={() => setValues(defaults)}
                  >
                    Reset
                  </Button>
                ) : null}
              </div>
              <PlaygroundControls
                controls={playground.controls}
                values={values}
                onValueChange={changeValue}
              />
            </section>
          ) : (
            <p className="pb-3 text-[13px] leading-snug text-muted-foreground">
              Try it in the preview. Its props, parts and every example are on{" "}
              <Link
                href={docsHref}
                className="text-foreground underline decoration-foreground/30 underline-offset-4 hover:decoration-foreground"
              >
                its docs page
              </Link>
              .
            </p>
          )}
        </div>
        <footer className="flex flex-col gap-2 border-t border-border/60 p-5">
          <div className="flex h-8 items-center justify-between gap-3">
            <h3 className="text-[13px] font-medium text-foreground">Install</h3>
            <Segmented
              label="Install as"
              value={distribution}
              options={DISTRIBUTION_OPTIONS}
              onValueChange={(next) =>
                setConfig({ ...config, distribution: next })
              }
            />
          </div>
          <InstallField distribution={distribution} slug={item.slug} />
          <CopyField
            value={code.status === "ready" ? code.importLine : undefined}
            label="Copy import"
            placeholder="Loading the import…"
          />
          <CopyCodeButton
            jsx={code.status === "ready" ? code.jsx : undefined}
          />
          {distribution === "package" ? (
            <p className="text-[12px] leading-snug text-muted-foreground">
              New app? Run <code className="font-mono">init</code> once for the
              theme and styles.{" "}
              <Link
                href="/docs/installation/install-methods"
                className="text-foreground underline decoration-foreground/30 underline-offset-4 hover:decoration-foreground"
              >
                Set up
              </Link>
            </p>
          ) : null}
        </footer>
      </aside>
    </div>
  )
}

const DIALOG_HEIGHT =
  "min-h-[min(640px,calc(100dvh-2rem))] lg:h-[min(720px,calc(100dvh-4rem))]"

/** While the playgrounds load: one quiet skeleton, shown after a beat. */
function ComponentDialogLoading({ title }: { title: string }) {
  return (
    <div role="status" aria-busy className={cn("relative", DIALOG_HEIGHT)}>
      <DialogTitle className="sr-only">{title}</DialogTitle>
      <span className="sr-only">Loading</span>
      <Skeleton className="absolute inset-0 animate-in rounded-[22px] delay-300 duration-300 fade-in-0 fill-mode-both" />
    </div>
  )
}

/** The playgrounds failed to load: say so and offer another try. */
class LoadBoundary extends React.Component<
  { title: string; children: React.ReactNode },
  { hasFailed: boolean }
> {
  state = { hasFailed: false }

  static getDerivedStateFromError() {
    return { hasFailed: true }
  }

  render() {
    if (!this.state.hasFailed) return this.props.children
    return (
      <div
        className={cn(
          "flex flex-col items-center justify-center gap-3 rounded-[22px] bg-background p-6 text-center",
          DIALOG_HEIGHT
        )}
      >
        <DialogTitle className="text-[15px] font-medium">
          {this.props.title} didn&apos;t load
        </DialogTitle>
        <DialogDescription className="text-[13px] text-muted-foreground">
          Check your connection and try again.
        </DialogDescription>
        <Button
          variant="secondary"
          size="sm"
          onClick={() => this.setState({ hasFailed: false })}
        >
          Try again
        </Button>
      </div>
    )
  }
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

/** One broken playground render can't take the dialog down. */
class PreviewBoundary extends React.Component<
  { children: React.ReactNode },
  { hasFailed: boolean }
> {
  state = { hasFailed: false }

  static getDerivedStateFromError() {
    return { hasFailed: true }
  }

  render() {
    if (!this.state.hasFailed) return this.props.children
    return (
      <p className="text-[13px] text-muted-foreground">
        This preview couldn&apos;t render. Its docs page has the working demo.
      </p>
    )
  }
}

/** A ghost icon button named by its tooltip; copies `value` when given. */
function IconAction({
  label,
  copiedLabel,
  value,
  icon,
  onClick,
  className,
  children,
}: {
  label: string
  copiedLabel?: string
  value?: string
  icon?: React.ReactNode
  onClick?: () => void
  className?: string
  children?: React.ReactNode
}) {
  const { isCopied, copyToClipboard } = useCopyToClipboard()
  const shown = isCopied && copiedLabel ? copiedLabel : label

  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            variant="ghost"
            size="icon-sm"
            className={className}
            onClick={() => {
              if (value !== undefined) void copyToClipboard(value)
              onClick?.()
            }}
          />
        }
      >
        {value !== undefined ? (
          isCopied ? (
            <CheckIcon />
          ) : (
            (icon ?? <CopyIcon />)
          )
        ) : (
          children
        )}
        <span className="sr-only" aria-live="polite">
          {shown}
        </span>
      </TooltipTrigger>
      <TooltipContent>{shown}</TooltipContent>
    </Tooltip>
  )
}

function InstallField({
  distribution,
  slug,
}: {
  distribution: Distribution
  slug: string
}) {
  const [config] = useConfig()
  return (
    <CopyField
      value={getInstallCommand(config.packageManager, distribution, slug)}
      label="Copy command"
    />
  )
}

/** One line of code to copy, such as a command or an import. */
function CopyField({
  value,
  label,
  placeholder,
}: {
  value: string | undefined
  label: string
  placeholder?: string
}) {
  const { isCopied, copyToClipboard } = useCopyToClipboard()

  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <button
            type="button"
            disabled={value === undefined}
            onClick={() => {
              if (value !== undefined) void copyToClipboard(value)
            }}
            className="group/copy flex h-(--density-36) w-full min-w-0 items-center gap-2.5 rounded-lg bg-foreground/[0.05] ps-3 pe-2.5 text-start font-mono text-[12px] text-foreground transition-colors duration-feedback ease-feedback outline-none hover:bg-foreground/[0.08] focus-visible:ring-2 focus-visible:ring-ring disabled:text-muted-foreground [&_svg]:size-(--density-icon-16) [&_svg]:shrink-0 [&_svg]:[stroke-width:var(--density-icon-stroke-16)]"
          />
        }
      >
        <span className="sr-only">{isCopied ? "Copied: " : `${label}: `}</span>
        <span className="min-w-0 flex-1 truncate">{value ?? placeholder}</span>
        {isCopied ? (
          <CheckIcon />
        ) : (
          <CopyIcon className="text-muted-foreground group-hover/copy:text-foreground" />
        )}
      </TooltipTrigger>
      <TooltipContent>{isCopied ? "Copied" : label}</TooltipContent>
    </Tooltip>
  )
}

/** The main action: the example's JSX, as the props are set now. */
function CopyCodeButton({ jsx }: { jsx: string | undefined }) {
  const { isCopied, copyToClipboard } = useCopyToClipboard()

  return (
    <Button
      className={cn("w-full", isCopied && "pointer-events-none")}
      disabled={jsx === undefined}
      onClick={() => {
        if (jsx !== undefined) void copyToClipboard(jsx)
      }}
    >
      {isCopied ? (
        <CheckIcon data-icon="inline-start" />
      ) : (
        <CopyIcon data-icon="inline-start" />
      )}
      <span aria-live="polite">{isCopied ? "Copied" : "Copy code"}</span>
    </Button>
  )
}
