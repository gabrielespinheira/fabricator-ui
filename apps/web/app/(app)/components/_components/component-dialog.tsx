"use client"

import * as React from "react"
import Link from "next/link"
import {
  ArrowLeftIcon,
  ArrowUpRightIcon,
  CheckIcon,
  LinkIcon,
  RotateCcwIcon,
} from "@fabricator-ui/icons"

import { getComponentGroup } from "@/lib/component-groups"
import { siteConfig } from "@/lib/config"
import { useCopyToClipboard } from "@/hooks/use-copy-to-clipboard"
import { Badge } from "@/styles/base-fabricator/ui/badge"
import { Button } from "@/styles/base-fabricator/ui/button"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/styles/base-fabricator/ui/dialog"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/styles/base-fabricator/ui/table"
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
import { CopyCommand } from "@/app/(app)/blocks/_components/copy-command"

import { getComponentHref } from "../_lib/gallery"
import {
  getDefaultValues,
  getPropRows,
  type PlaygroundValue,
  type PlaygroundValues,
  type PropRow,
} from "../_lib/playground"
import { CodeView, ExampleCode } from "./component-code"
import { ComponentDemo } from "./component-demo"
import { PlaygroundControls } from "./playground-controls"
import { PLAYGROUNDS, type Playground } from "./playgrounds"

type View = "preview" | "code"

function isView(value: unknown): value is View {
  return value === "preview" || value === "code"
}

/**
 * One component, opened from its card: a stage with Preview and Code, its
 * props to try beside it, and what it is for under both. Keeps the last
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
        className="max-h-[calc(100dvh-1rem)] grid-cols-[minmax(0,1fr)] gap-2 overflow-y-auto overscroll-contain rounded-[28px] bg-surface-2 p-2 sm:max-h-[calc(100dvh-2rem)] sm:max-w-[min(1180px,calc(100%-2rem))]"
      >
        {shownItem ? (
          <ComponentDialogBody
            key={shownItem.slug}
            item={shownItem}
            description={shownDescription}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  )
}

function ComponentDialogBody({
  item,
  description,
}: {
  item: GalleryItem
  description: string | undefined
}) {
  const playground = PLAYGROUNDS[item.slug]
  const [view, setView] = React.useState<View>("preview")
  const [values, setValues] = React.useState<PlaygroundValues>(() =>
    playground ? getDefaultValues(playground.controls) : {}
  )
  const [run, setRun] = React.useState(0)
  const docsHref = `/docs/components/base/${item.slug}`
  const filename = `components/${item.slug}-example.tsx`
  const changeValue = React.useCallback(
    (name: string, value: PlaygroundValue) =>
      setValues((current) => ({ ...current, [name]: value })),
    []
  )

  return (
    <>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-2 lg:h-[min(640px,calc(100dvh-12rem))] lg:grid-cols-[minmax(0,1fr)_320px]">
        <Tabs
          value={view}
          onValueChange={(next) => {
            if (isView(next)) setView(next)
          }}
          className="relative isolate min-h-[min(420px,60dvh)] gap-0 overflow-hidden rounded-[22px] bg-background shadow-surface-1 lg:min-h-0"
        >
          <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex items-center justify-between p-3 *:pointer-events-auto">
            <DialogClose
              render={
                <Button
                  variant="ghost"
                  size="icon-sm"
                  className="rounded-full"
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
            <span aria-hidden className="size-(--density-36)" />
          </div>
          <TabsContent
            value="preview"
            className="flex min-h-0 flex-1 items-center-safe justify-center overflow-auto px-6 pt-20 pb-20"
          >
            <div
              key={run}
              className="flex w-full max-w-full min-w-0 items-center justify-center"
            >
              {playground ? (
                <PreviewBoundary>{playground.render(values)}</PreviewBoundary>
              ) : (
                <ComponentDemo item={item} />
              )}
            </div>
          </TabsContent>
          <TabsContent
            value="code"
            className="flex min-h-0 flex-1 flex-col overflow-hidden pt-16"
          >
            {playground ? (
              <CodeView code={playground.code(values)} filename={filename} />
            ) : (
              <ExampleCode
                slug={item.slug}
                filename={filename}
                docsHref={docsHref}
              />
            )}
          </TabsContent>
          {view === "preview" ? (
            <StageActions
              slug={item.slug}
              docsHref={docsHref}
              onReplay={() => setRun(run + 1)}
            />
          ) : null}
        </Tabs>
        <aside className="flex flex-col gap-4 rounded-[22px] bg-background p-4 shadow-surface-1">
          <div className="flex items-center justify-between gap-3">
            <DialogTitle className="text-[16px] font-medium">
              {item.title}
            </DialogTitle>
            <Badge variant="secondary">{getComponentGroup(item.slug)}</Badge>
          </div>
          {playground ? (
            <PlaygroundControls
              controls={playground.controls}
              values={values}
              onValueChange={changeValue}
            />
          ) : (
            <p className="text-[13px] text-muted-foreground">
              This one is best tried in the preview. Its props and variants are
              on the docs page.
            </p>
          )}
          <div className="mt-auto flex flex-col gap-2 pt-2">
            <CopyCommand args={`add ${item.slug}`} className="w-full" />
            <Button
              className="w-full"
              nativeButton={false}
              render={<Link href={docsHref} />}
            >
              Open the docs
              <ArrowUpRightIcon data-icon="inline-end" />
            </Button>
          </div>
        </aside>
      </div>
      <ComponentDetails
        item={item}
        description={description}
        playground={playground}
        docsHref={docsHref}
      />
    </>
  )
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

function StageActions({
  slug,
  docsHref,
  onReplay,
}: {
  slug: string
  docsHref: string
  onReplay: () => void
}) {
  const { isCopied, copyToClipboard } = useCopyToClipboard()

  return (
    <div className="absolute end-3 bottom-3 z-10 flex gap-1.5">
      <StageAction label="Replay" onClick={onReplay}>
        <RotateCcwIcon />
      </StageAction>
      <StageAction
        label={isCopied ? "Link copied" : "Copy link"}
        onClick={() =>
          void copyToClipboard(`${siteConfig.url}${getComponentHref(slug)}`)
        }
      >
        {isCopied ? <CheckIcon /> : <LinkIcon />}
      </StageAction>
      <Tooltip>
        <TooltipTrigger
          render={
            <Button
              variant="secondary"
              size="icon-sm"
              className="rounded-full"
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
  )
}

function StageAction({
  label,
  onClick,
  children,
}: {
  label: string
  onClick: () => void
  children: React.ReactNode
}) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            variant="secondary"
            size="icon-sm"
            className="rounded-full"
            onClick={onClick}
          />
        }
      >
        {children}
        <span className="sr-only">{label}</span>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  )
}

function ComponentDetails({
  item,
  description,
  playground,
  docsHref,
}: {
  item: GalleryItem
  description: string | undefined
  playground: Playground | undefined
  docsHref: string
}) {
  return (
    <section className="flex flex-col gap-6 rounded-[22px] bg-background p-6 shadow-surface-1 sm:p-8">
      <div className="flex max-w-[640px] flex-col gap-2">
        <h3 className="text-[16px] font-medium">{item.title}</h3>
        <DialogDescription className="text-[14px] leading-relaxed text-muted-foreground">
          {description ?? `${item.title}, a Fabricator UI component.`}
        </DialogDescription>
        <p className="text-[13px] text-muted-foreground">
          Free under MIT.{" "}
          <a
            href={`${siteConfig.links.github}/blob/main/LICENSE.md`}
            className="text-foreground underline decoration-foreground/30 underline-offset-4 hover:decoration-foreground"
          >
            Licence
          </a>
        </p>
      </div>
      {playground ? (
        <PropsTable rows={getPropRows(playground.controls)} />
      ) : null}
      <p className="text-[13px] text-muted-foreground">
        Every prop, part and example is on{" "}
        <Link
          href={docsHref}
          className="text-foreground underline decoration-foreground/30 underline-offset-4 hover:decoration-foreground"
        >
          the {item.title} docs
        </Link>
        .
      </p>
    </section>
  )
}

/** A table from `sm` up; on a phone, one stacked entry per prop. */
function PropsTable({ rows }: { rows: PropRow[] }) {
  const chip =
    "w-fit rounded-md bg-hover px-1.5 py-0.5 font-mono text-[12px] text-foreground"

  return (
    <>
      <dl className="flex flex-col gap-4 sm:hidden">
        {rows.map((row) => (
          <div key={row.name} className="flex flex-col gap-1">
            <dt className={chip}>{row.name}</dt>
            <dd className="font-mono text-[12px] text-muted-foreground">
              {row.type} = {row.defaultValue}
            </dd>
            <dd className="text-[13px] text-muted-foreground">
              {row.description}
            </dd>
          </div>
        ))}
      </dl>
      <div className="hidden sm:block">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Prop</TableHead>
              <TableHead>Type</TableHead>
              <TableHead>Default</TableHead>
              <TableHead>Description</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => (
              <TableRow key={row.name}>
                <TableCell>
                  <code className={chip}>{row.name}</code>
                </TableCell>
                <TableCell className="max-w-56 font-mono text-[12px] whitespace-normal text-muted-foreground">
                  {row.type}
                </TableCell>
                <TableCell className="font-mono text-[12px] text-muted-foreground">
                  {row.defaultValue}
                </TableCell>
                <TableCell className="min-w-56 whitespace-normal text-muted-foreground">
                  {row.description}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </>
  )
}
