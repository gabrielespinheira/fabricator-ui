"use client"

import * as React from "react"
import { cn } from "cn"

import { SaasPicture } from "@/registry/bases/__base__/blocks/saas-01/components/saas-art"
import { saasIcons } from "@/registry/bases/__base__/blocks/saas-01/components/saas-icons"
import {
  SaasWaiting,
  SaasWaitingRows,
} from "@/registry/bases/__base__/blocks/saas-01/components/saas-loading"
import {
  PersonAvatar,
  SaasHeader,
  SaasIconButton,
  SaasLinkButton,
  SaasList,
  SaasRow,
} from "@/registry/bases/__base__/blocks/saas-01/components/saas-parts"
import {
  notifySaas,
  useSaas,
  useSaasQuery,
} from "@/registry/bases/__base__/blocks/saas-01/hooks/use-saas"
import {
  PEOPLE,
  TEAM,
} from "@/registry/bases/__base__/blocks/saas-01/lib/saas-data"
import {
  createDoc,
  getDocPath,
  getDocTree,
  type PersonId,
  type SaasDoc,
  type SaasDocComment,
  type SaasDocNode,
  type SaasStatus,
} from "@/registry/bases/__base__/blocks/saas-01/lib/saas-model"
import {
  AppShellContent,
  useAppShell,
} from "@/registry/bases/__base__/ui/app-shell"
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/registry/bases/__base__/ui/breadcrumb"
import { Button } from "@/registry/bases/__base__/ui/button"
import {
  Editor,
  EditorBlockHandle,
  EditorBubbleMenu,
  EditorContent,
  EditorKeyboardBar,
  EditorLinkPopover,
  EditorSlashMenu,
} from "@/registry/bases/__base__/ui/editor"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/registry/bases/__base__/ui/popover"
import {
  type PropertyDefinition,
  PropertyList,
} from "@/registry/bases/__base__/ui/properties"
import { Skeleton } from "@/registry/bases/__base__/ui/skeleton"

const SECTIONS = ["Private", "Company"] as const

const COVERS = [
  "/media/saas/cover-dawn.webp",
  "/media/saas/cover-sky.webp",
  "/media/saas/cover-paper.webp",
  "/media/saas/cover-forest.webp",
]

const STATUSES: Record<string, SaasStatus["tone"]> = {
  Draft: "active",
  "In progress": "active",
  Ready: "done",
  Published: "done",
}

const PROPERTIES: PropertyDefinition[] = [
  {
    id: "owner",
    name: "Owner",
    type: "person",
    options: TEAM.map((id) => ({
      value: id,
      label: PEOPLE[id].name,
      image: PEOPLE[id].image,
    })),
  },
  {
    id: "status",
    name: "Status",
    type: "status",
    options: [
      { value: "Draft", label: "Draft", group: "todo", color: "gray" },
      {
        value: "In progress",
        label: "In progress",
        group: "inProgress",
        color: "yellow",
      },
      { value: "Ready", label: "Ready", group: "complete", color: "green" },
      {
        value: "Published",
        label: "Published",
        group: "complete",
        color: "blue",
      },
    ],
  },
]

/** Pages like a notebook's: a cover, properties, and blocks people move. */
export default function SaasDocs() {
  const { state, dispatch } = useSaas()
  const { isLoading } = useSaasQuery("docs")
  const { size } = useAppShell()
  const doc = state.docs.find(({ id }) => id === state.open.docs)
  // The sidebar lists the pages. A phone keeps it closed, so Docs opens on them.
  const isList = size === "phone" && !state.isDetail

  return (
    <>
      <SaasHeader
        title="Docs"
        detail={doc?.title || "Untitled"}
        path={!isLoading && doc && !isList && <DocBreadcrumb doc={doc} />}
      >
        {doc && !isLoading && !isList && (
          <>
            <span className="hidden text-(length:--type-sm-size) leading-(--type-sm-leading) text-muted-foreground @3xl/app-shell:inline">
              Edited {doc.edited}
            </span>
            <SaasIconButton
              label={
                doc.isFavorite ? "Remove from favorites" : "Add to favorites"
              }
              aria-pressed={doc.isFavorite}
              data-icon-style="outline"
              className="aria-pressed:text-warning-text aria-pressed:[&_svg]:fill-current"
              onClick={() =>
                dispatch({
                  type: "doc",
                  id: doc.id,
                  patch: { isFavorite: !doc.isFavorite },
                })
              }
            >
              {saasIcons.star}
            </SaasIconButton>
          </>
        )}
        <SaasIconButton
          label="New page"
          onClick={() =>
            dispatch({ type: "doc-add", doc: createDoc(crypto.randomUUID()) })
          }
        >
          {saasIcons.compose}
        </SaasIconButton>
      </SaasHeader>
      <AppShellContent>
        {isList ? (
          <DocList isLoading={isLoading} />
        ) : isLoading ? (
          <WaitingPage />
        ) : (
          doc && <DocPage key={doc.id} doc={doc} />
        )}
      </AppShellContent>
    </>
  )
}

/** The pages the open one is inside, each a press away. */
function DocBreadcrumb({ doc }: { doc: SaasDoc }) {
  const { state, open } = useSaas()
  return (
    <Breadcrumb className="min-w-0">
      <BreadcrumbList className="flex-nowrap">
        <BreadcrumbSeparator />
        {getDocPath(state.docs, doc).map((parent) => (
          <React.Fragment key={parent.id}>
            <BreadcrumbItem className="max-@2xl/app-shell:hidden min-w-0">
              <BreadcrumbLink
                className="truncate"
                render={
                  <button
                    type="button"
                    onClick={() => open("docs", parent.id)}
                  />
                }
              >
                {parent.title || "Untitled"}
              </BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator className="max-@2xl/app-shell:hidden" />
          </React.Fragment>
        ))}
        <BreadcrumbItem className="min-w-0">
          <BreadcrumbPage className="truncate">
            {doc.title || "Untitled"}
          </BreadcrumbPage>
        </BreadcrumbItem>
      </BreadcrumbList>
    </Breadcrumb>
  )
}

/** Every page, by section, with the ones inside another set in under it. */
function DocList({ isLoading }: { isLoading: boolean }) {
  const { state, open } = useSaas()
  const rows = getDocRows(getDocTree(state.docs))
  return (
    <div className="flex flex-col gap-(--density-gap-16) px-(--density-8) pb-(--density-gap-16)">
      {SECTIONS.map((section) => (
        <section key={section} aria-labelledby={`saas-docs-${section}`}>
          <h2
            id={`saas-docs-${section}`}
            className="px-(--density-8) pb-(--density-4) text-(length:--type-sm-size) leading-(--type-sm-leading) text-muted-foreground"
          >
            {section}
          </h2>
          {isLoading ? (
            <SaasWaitingRows
              count={section === "Private" ? 3 : 7}
              rowClassName="h-10"
            />
          ) : (
            <SaasList>
              {rows
                .filter(({ doc }) => doc.section === section)
                .map(({ doc, depth }) => (
                  <div
                    key={doc.id}
                    style={{ paddingInlineStart: `${depth * 1.5}rem` }}
                  >
                    <SaasRow
                      media={doc.icon}
                      title={doc.title || "Untitled"}
                      onClick={() => open("docs", doc.id)}
                    />
                  </div>
                ))}
            </SaasList>
          )}
        </section>
      ))}
    </div>
  )
}

function getDocRows(
  nodes: SaasDocNode[],
  depth = 0
): { doc: SaasDoc; depth: number }[] {
  return nodes.flatMap(({ doc, children }) => [
    { doc, depth },
    ...getDocRows(children, depth + 1),
  ])
}

/** The pages inside this one, at its end. */
function DocChildren({ doc }: { doc: SaasDoc }) {
  const { state, open } = useSaas()
  const children = state.docs.filter(({ parentId }) => parentId === doc.id)
  if (children.length === 0) return null
  return (
    <section
      aria-labelledby="saas-doc-children"
      className="mt-(--density-gap-32)"
    >
      <h2
        id="saas-doc-children"
        className="pb-(--density-4) text-(length:--type-sm-size) leading-(--type-sm-leading) text-muted-foreground"
      >
        Pages inside
      </h2>
      <SaasList className="-mx-(--density-8)">
        {children.map((child) => (
          <SaasRow
            key={child.id}
            media={child.icon}
            title={child.title || "Untitled"}
            meta={child.edited}
            onClick={() => open("docs", child.id)}
          />
        ))}
      </SaasList>
    </section>
  )
}

function WaitingPage() {
  return (
    <SaasWaiting className="@container/doc">
      <Skeleton className="h-32 w-full rounded-none @2xl/doc:h-44" />
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-(--density-gap-24) px-(--density-16) pt-11 @2xl/doc:px-14">
        <Skeleton className="h-10 w-3/4 @2xl/doc:h-12" />
        <Skeleton className="h-16 w-full max-w-md" />
        <Skeleton className="h-96 w-full" />
      </div>
    </SaasWaiting>
  )
}

function DocPage({ doc }: { doc: SaasDoc }) {
  const { dispatch } = useSaas()
  const update = (patch: Partial<SaasDoc>) =>
    dispatch({ type: "doc", id: doc.id, patch: { edited: "Now", ...patch } })

  return (
    <div className="@container/doc">
      <div className="group/cover relative">
        <SaasPicture
          src={COVERS[doc.cover]}
          className="h-32 w-full @2xl/doc:h-44"
        />
        <Button
          variant="secondary"
          size="sm"
          className="absolute end-(--density-16) bottom-(--density-16) opacity-0 transition-opacity duration-feedback group-hover/cover:opacity-100 focus-visible:opacity-100 pointer-coarse:opacity-100"
          onClick={() => update({ cover: (doc.cover + 1) % COVERS.length })}
        >
          Change cover
        </Button>
      </div>
      <article className="relative mx-auto w-full max-w-3xl px-(--density-16) pb-24 @2xl/doc:px-14">
        <div
          aria-hidden
          className="-mt-9 mb-(--density-16) text-[64px] leading-none"
        >
          {doc.icon}
        </div>
        <textarea
          rows={1}
          aria-label="Page title"
          placeholder="Untitled"
          value={doc.title}
          onChange={(event) =>
            update({ title: event.target.value.replaceAll("\n", " ") })
          }
          className="field-sizing-content w-full resize-none bg-transparent font-heading text-[32px] leading-10 font-bold tracking-tight text-balance outline-none placeholder:text-muted-foreground @2xl/doc:text-[40px] @2xl/doc:leading-12"
        />
        <PropertyList
          className="mt-(--density-gap-16) max-w-md"
          properties={PROPERTIES}
          getValue={(id) => (id === "owner" ? doc.owner : doc.status.label)}
          onValueChange={(id, value) => {
            if (typeof value !== "string") return
            update(
              id === "owner"
                ? { owner: value as PersonId }
                : {
                    status: { label: value, tone: STATUSES[value] ?? "active" },
                  }
            )
          }}
        />
        {doc.links.length > 0 && (
          <ul
            aria-label="Linked records"
            className="mt-(--density-gap-12) flex flex-wrap gap-(--density-gap-8)"
          >
            {doc.links.map((link) => (
              <li key={link.title} className="min-w-0">
                <SaasLinkButton link={link} />
              </li>
            ))}
          </ul>
        )}
        <DocBody doc={doc} onChange={(markdown) => update({ markdown })} />
        <DocChildren doc={doc} />
      </article>
    </div>
  )
}

/**
 * The page's blocks, with each comment in the margin beside the block it is
 * about. A phone has no margin, so its comments follow the page.
 */
function DocBody({
  doc,
  onChange,
}: {
  doc: SaasDoc
  onChange: (markdown: string) => void
}) {
  const { dispatch } = useSaas()
  const bodyRef = React.useRef<HTMLDivElement>(null)
  const [tops, setTops] = React.useState<Record<string, number>>({})
  const { comments } = doc

  React.useLayoutEffect(() => {
    const body = bodyRef.current
    if (!body || comments.length === 0) return
    const place = () => {
      const blocks = [...body.querySelectorAll<HTMLElement>("[data-block-id]")]
      const origin = body.getBoundingClientRect().top
      setTops(
        Object.fromEntries(
          comments.flatMap(({ id, block }) => {
            const target = blocks.find((element) =>
              element.textContent?.trim().startsWith(block)
            )
            if (!target) return []
            const { top } = target.getBoundingClientRect()
            return [[id, Math.round(top - origin)]]
          })
        )
      )
    }
    place()
    const observer = new ResizeObserver(place)
    observer.observe(body)
    return () => observer.disconnect()
  }, [comments, doc.markdown])

  const resolve = (commentId: string) => {
    dispatch({ type: "comment-resolve", id: doc.id, commentId })
    notifySaas("Comment resolved")
  }

  return (
    <div ref={bodyRef} className="relative mt-(--density-gap-24)">
      <Editor
        value={doc.markdown}
        onValueChange={onChange}
        placeholder="Write, or press / for blocks"
        // The page is the surface; the sides hold each block's handle.
        className="-mx-14 overflow-visible rounded-none bg-transparent shadow-none ring-0 data-focused:ring-0 @max-2xl/doc:mx-0"
      >
        <EditorContent
          size="lg"
          aria-label="Page"
          className="min-h-40 px-14 @max-2xl/doc:px-0"
        />
        <EditorBlockHandle />
        <EditorSlashMenu />
        <EditorBubbleMenu />
        <EditorLinkPopover />
        <EditorKeyboardBar />
      </Editor>
      {comments.map((comment) => {
        const top = tops[comment.id]
        return (
          <React.Fragment key={comment.id}>
            {top !== undefined && (
              <Popover>
                <PopoverTrigger
                  render={
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`Comment from ${PEOPLE[comment.author].name}`}
                    />
                  }
                  style={{ top }}
                  className="absolute -end-11 text-warning-text @max-2xl/doc:hidden"
                >
                  {saasIcons.comment}
                </PopoverTrigger>
                <PopoverContent align="end" className="w-72">
                  <DocComment comment={comment} onResolve={resolve} />
                </PopoverContent>
              </Popover>
            )}
            <DocComment
              comment={comment}
              onResolve={resolve}
              className={cn(
                "mt-(--density-gap-24) rounded-(--radius-surface) bg-muted p-(--density-12)",
                top !== undefined && "@2xl/doc:hidden"
              )}
            />
          </React.Fragment>
        )
      })}
    </div>
  )
}

function DocComment({
  comment,
  onResolve,
  className,
}: {
  comment: SaasDocComment
  onResolve: (commentId: string) => void
  className?: string
}) {
  return (
    <div className={cn("flex gap-(--density-10)", className)}>
      <PersonAvatar id={comment.author} size="sm" />
      <div className="flex min-w-0 flex-1 flex-col gap-(--density-4)">
        <p className="flex items-baseline gap-(--density-6)">
          <span className="font-medium">{PEOPLE[comment.author].name}</span>
          <span className="text-(length:--type-sm-size) leading-(--type-sm-leading) text-muted-foreground tabular-nums">
            {comment.time}
          </span>
        </p>
        <p className="text-pretty">{comment.text}</p>
        <Button
          variant="outline"
          size="sm"
          className="mt-(--density-4) self-start"
          onClick={() => onResolve(comment.id)}
        >
          Resolve
        </Button>
      </div>
    </div>
  )
}
