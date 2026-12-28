import { Suspense } from "react"
import Link from "next/link"
import { notFound } from "next/navigation"
import { mdxComponents } from "@/mdx-components"
import { ArrowLeftIcon, ArrowRightIcon } from "@fabricator-ui/icons"
import { cn } from "cn"

import { getDateFromFile, isChangelogEntry } from "@/lib/changelog"
import { formatChangelogDate } from "@/lib/changelog-order"
import { getDocsNeighbours } from "@/lib/docs-explorer"
import { getDocsExplorerPages } from "@/lib/docs-explorer-pages"
import { getDocsOverview } from "@/lib/docs-overview"
import { isWideDocsPage } from "@/lib/docs-wide-pages"
import { replaceComponentsList } from "@/lib/llm"
import { source } from "@/lib/source"
import { absoluteUrl } from "@/lib/utils"
import { DocsCopyPage } from "@/components/fabricator/docs-copy-page"
import {
  DocsOverview,
  DocsOverviewWithSearch,
} from "@/components/fabricator/docs-overview"
import { AppShellPageTitle } from "@/styles/base-fabricator/ui/app-shell"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/styles/base-fabricator/ui/tooltip"
import { BLOCKS } from "@/app/(app)/blocks/_lib/block-list"

export const revalidate = false
export const dynamic = "force-static"
export const dynamicParams = false

export function generateStaticParams() {
  return source.generateParams()
}

export async function generateMetadata(props: {
  params: Promise<{ slug: string[] }>
}) {
  const params = await props.params
  const page = source.getPage(params.slug)

  if (!page) {
    notFound()
  }

  const doc = page.data

  if (!doc.title || !doc.description) {
    notFound()
  }

  return {
    title: doc.title,
    description: doc.description,
    alternates: {
      canonical: page.url,
    },
    openGraph: {
      title: doc.title,
      description: doc.description,
      type: "article",
      url: absoluteUrl(page.url),
      images: [
        {
          url: `/og?title=${encodeURIComponent(
            doc.title
          )}&description=${encodeURIComponent(doc.description)}`,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: doc.title,
      description: doc.description,
      images: [
        {
          url: `/og?title=${encodeURIComponent(
            doc.title
          )}&description=${encodeURIComponent(doc.description)}`,
        },
      ],
    },
  }
}

export default async function Page(props: {
  params: Promise<{ slug: string[] }>
}) {
  const params = await props.params
  const page = source.getPage(params.slug)
  if (!page) {
    notFound()
  }

  const doc = page.data
  const MDX = doc.body
  const isChangelog = params.slug?.[0] === "changelog"
  const changelogDate = isChangelogEntry(params.slug ?? [])
    ? getDateFromFile(params.slug)
    : null
  const neighbours = isChangelog
    ? { previous: null, next: null }
    : getDocsNeighbours(
        source
          .getPages()
          .map((page) => ({ url: page.url, title: page.data.title })),
        page.url
      )
  const raw = replaceComponentsList(await page.data.getText("raw"))
  // On /docs the overview above holds the page title and lead, so the
  // introduction reads as one more section of the page.
  const isOverview = page.url === "/docs"
  const overview = isOverview && {
    ...getDocsOverview(getDocsExplorerPages()),
    blockCount: BLOCKS.length,
  }

  return (
    <>
      {/* In the page, not the layout: Next scrolls a new page into view, so
          an overview above it would be skipped when navigating to /docs. */}
      {overview && (
        <Suspense fallback={<DocsOverview {...overview} search="" />}>
          <DocsOverviewWithSearch {...overview} />
        </Suspense>
      )}
      <div
        data-slot="docs"
        data-wide={isWideDocsPage(page.url) || undefined}
        className="flex items-start"
      >
        <div className="flex min-w-0 flex-1 flex-col">
          <div
            className={cn(
              "mx-auto flex w-full min-w-0 flex-1 flex-col gap-6 pb-16 text-foreground",
              // The introduction's title and actions keep to a column beside
              // its prose, which stays at a reading width.
              isOverview &&
                "@4xl:grid @4xl:grid-cols-[minmax(0,1fr)_minmax(0,44rem)] @4xl:gap-x-10"
            )}
          >
            <header
              className={cn(
                "flex flex-col gap-2",
                isOverview && "@4xl:sticky @4xl:top-6 @4xl:self-start"
              )}
            >
              {changelogDate && (
                <time
                  dateTime={changelogDate.toISOString().slice(0, 10)}
                  className="text-[13px] font-medium text-muted-foreground"
                >
                  {formatChangelogDate(changelogDate)}
                </time>
              )}
              <div
                className={cn(
                  "flex items-start justify-between gap-4",
                  isOverview && "items-center @4xl:flex-col @4xl:items-start"
                )}
              >
                {isOverview ? (
                  <h2 className="text-xl font-semibold tracking-tight">
                    {doc.title}
                  </h2>
                ) : (
                  <AppShellPageTitle>{doc.title}</AppShellPageTitle>
                )}
                <div className="docs-nav flex shrink-0 items-center gap-1">
                  <div className="hidden sm:block">
                    <DocsCopyPage page={raw} url={absoluteUrl(page.url)} />
                  </div>
                  {neighbours.previous && (
                    <Tooltip>
                      <TooltipTrigger
                        render={
                          <Link
                            href={neighbours.previous.url}
                            className={NAV_ICON_CLASS}
                            aria-label="Previous"
                          />
                        }
                      >
                        <ArrowLeftIcon aria-hidden />
                      </TooltipTrigger>
                      <TooltipContent>
                        Previous · {neighbours.previous.title}
                      </TooltipContent>
                    </Tooltip>
                  )}
                  {neighbours.next && (
                    <Tooltip>
                      <TooltipTrigger
                        render={
                          <Link
                            href={neighbours.next.url}
                            className={NAV_ICON_CLASS}
                            aria-label="Next"
                          />
                        }
                      >
                        <ArrowRightIcon aria-hidden />
                      </TooltipTrigger>
                      <TooltipContent>
                        Next · {neighbours.next.title}
                      </TooltipContent>
                    </Tooltip>
                  )}
                </div>
              </div>
              {doc.description && !isOverview && (
                <p className="max-w-[66ch] text-[15px] leading-[1.5] text-pretty text-muted-foreground">
                  {doc.description}
                </p>
              )}
            </header>
            <div className="typeset w-full flex-1 *:data-[slot=alert]:first:mt-0">
              <MDX components={mdxComponents} />
            </div>
            <nav
              className={cn(
                "mt-4 hidden items-center gap-2 border-t pt-5 sm:flex",
                isOverview && "@4xl:col-start-2"
              )}
            >
              {neighbours.previous && (
                <Link href={neighbours.previous.url} className={NAV_LINK_CLASS}>
                  <ArrowLeftIcon className="size-(--density-icon-14) shrink-0 [stroke-width:var(--density-icon-stroke-14)] rtl:rotate-180" />
                  {neighbours.previous.title}
                </Link>
              )}
              {neighbours.next && (
                <Link
                  href={neighbours.next.url}
                  className={cn(NAV_LINK_CLASS, "ms-auto")}
                >
                  {neighbours.next.title}
                  <ArrowRightIcon className="size-(--density-icon-14) shrink-0 [stroke-width:var(--density-icon-stroke-14)] rtl:rotate-180" />
                </Link>
              )}
            </nav>
          </div>
        </div>
      </div>
    </>
  )
}

const NAV_ICON_CLASS =
  "flex size-8 items-center justify-center rounded-lg text-muted-foreground outline-none transition-colors duration-feedback ease-feedback hover:bg-hover hover:text-foreground focus-visible:ring-1 focus-visible:ring-focus-ring [&_svg]:size-(--density-icon-16) [&_svg]:[stroke-width:var(--density-icon-stroke-16)] rtl:[&_svg]:rotate-180"

const NAV_LINK_CLASS =
  "flex h-9 items-center gap-2 rounded-lg border px-3 text-[14px] font-medium text-muted-foreground outline-none transition-colors duration-feedback ease-feedback hover:bg-hover hover:text-foreground focus-visible:ring-1 focus-visible:ring-focus-ring"
