import { Suspense } from "react"
import Link from "next/link"
import { notFound } from "next/navigation"
import { mdxComponents, nativeMdxComponents } from "@/mdx-components"
import { ArrowLeftIcon, ArrowRightIcon } from "@fabricator-ui/icons"
import { cn } from "cn"

import { getDateFromFile, isChangelogEntry } from "@/lib/changelog"
import { formatChangelogDate } from "@/lib/changelog-order"
import {
  DOCS_VARIANTS_ID,
  getComponentPageName,
  getPagePlatforms,
  isReactNativeOnlyPage,
  toComponentMarkdown,
} from "@/lib/component-page"
import { compositeRoot } from "@/lib/composite"
import { getDocsNeighbours } from "@/lib/docs-explorer"
import { getDocsExplorerPages } from "@/lib/docs-explorer-pages"
import { getDocsOverview } from "@/lib/docs-overview"
import { getDocsScope, type DocsScope } from "@/lib/docs-scope"
import { isWideDocsPage } from "@/lib/docs-wide-pages"
import { processMdxForLLMs, replaceComponentsList } from "@/lib/llm"
import { getNativeDoc } from "@/lib/native-docs"
import { SITE_STYLE_NAME } from "@/lib/site-style"
import { source } from "@/lib/source"
import { absoluteUrl } from "@/lib/utils"
import { BaseToaster } from "@/components/base-preview"
import { DocsCopyPage } from "@/components/fabricator/docs-copy-page"
import {
  CompositeOverview,
  DocsOverview,
  DocsOverviewWithSearch,
} from "@/components/fabricator/docs-overview"
import {
  DocsPlatformOptions,
  DocsPlatformOptionsFallback,
  DocsVariantsScript,
} from "@/components/fabricator/docs-platform-options"
import { AppShellPageTitle } from "@/styles/base-fabricator/ui/app-shell"

type RouteProps = { params: Promise<{ slug?: string[] }> }

export function createDocsRoute(scope: DocsScope) {
  function generateStaticParams() {
    return source
      .getPages()
      .filter((page) => getDocsScope(page.url) === scope)
      .map(({ slugs }) => ({
        slug: scope === "composite" ? slugs.slice(1) : slugs,
      }))
  }

  async function getPage({ params }: RouteProps) {
    const { slug = [] } = await params
    const page = source.getPage(
      scope === "composite" ? ["composite", ...slug] : slug
    )
    if (!page || getDocsScope(page.url) !== scope) notFound()
    return page
  }

  async function generateMetadata(props: RouteProps) {
    return getMetadata(await getPage(props))
  }

  async function Page(props: RouteProps) {
    return <DocsPage page={await getPage(props)} />
  }

  return { generateStaticParams, generateMetadata, Page }
}

type Page = ReturnType<typeof source.getPages>[number]

function getMetadata(page: Page) {
  const doc = page.data

  if (!doc.title || !doc.description) {
    notFound()
  }

  return {
    title:
      getDocsScope(page.url) === "composite" && page.url !== compositeRoot
        ? doc.title + " · Composite"
        : doc.title,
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

async function DocsPage({ page }: { page: Page }) {
  const doc = page.data
  const MDX = doc.body
  const isChangelog = page.slugs[0] === "changelog"
  const changelogDate = isChangelogEntry(page.slugs)
    ? getDateFromFile(page.slugs)
    : null
  const neighbours = isChangelog
    ? { previous: null, next: null }
    : getDocsNeighbours(
        source
          .getPages()
          .map((page) => ({ url: page.url, title: page.data.title })),
        page.url
      )
  const pageRaw = await page.data.getText("raw")
  const componentName = getComponentPageName(page.slugs)
  const nativeDoc = componentName ? getNativeDoc(componentName) : undefined
  const platforms = componentName
    ? getPagePlatforms({
        hasReact: !isReactNativeOnlyPage(pageRaw),
        hasReactNative: nativeDoc !== undefined,
      })
    : []
  const NativeMDX = nativeDoc?.body
  const raw =
    getDocsScope(page.url) === "composite"
      ? processMdxForLLMs(pageRaw, SITE_STYLE_NAME)
      : replaceComponentsList(
          toComponentMarkdown({
            page: pageRaw,
            reactNative: nativeDoc ? await nativeDoc.getText("raw") : null,
          })
        )
  // On /docs the overview above holds the page title and lead, so the
  // introduction reads as one more section of the page.
  const isOverview = page.url === "/docs"
  const overview = isOverview && getDocsOverview(getDocsExplorerPages())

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
              "mx-auto flex w-full min-w-0 flex-1 flex-col gap-8 pb-16 text-foreground",
              isOverview && "gap-3"
            )}
          >
            <header className="flex flex-col gap-2">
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
                  isOverview && "items-center"
                )}
              >
                {isOverview ? (
                  <h2 className="text-base font-semibold tracking-tight">
                    {doc.title}
                  </h2>
                ) : (
                  <AppShellPageTitle>{doc.title}</AppShellPageTitle>
                )}
                <div
                  className={cn(
                    "docs-nav flex shrink-0 items-center gap-1 pt-1",
                    isOverview && "pt-0"
                  )}
                >
                  <div className="hidden sm:block">
                    <DocsCopyPage page={raw} url={absoluteUrl(page.url)} />
                  </div>
                  {neighbours.previous && (
                    <Link
                      href={neighbours.previous.url}
                      className={NAV_ICON_CLASS}
                    >
                      <ArrowLeftIcon />
                      <span className="sr-only">Previous</span>
                    </Link>
                  )}
                  {neighbours.next && (
                    <Link href={neighbours.next.url} className={NAV_ICON_CLASS}>
                      <span className="sr-only">Next</span>
                      <ArrowRightIcon />
                    </Link>
                  )}
                </div>
              </div>
              {doc.description && !isOverview && (
                <p className="max-w-[85%] text-[14px] text-balance text-muted-foreground">
                  {doc.description}
                </p>
              )}
              {platforms.length > 0 && (
                <div className="pt-2">
                  <Suspense
                    fallback={
                      <DocsPlatformOptionsFallback platforms={platforms} />
                    }
                  >
                    <DocsPlatformOptions platforms={platforms} />
                  </Suspense>
                  {platforms.includes("react") && <BaseToaster />}
                </div>
              )}
            </header>
            {page.url === compositeRoot && <CompositeOverview />}
            {platforms.length > 0 ? (
              // Both halves are in the HTML; data-docs-platform shows one.
              // DocsVariantsScript sets it from ?platform= before paint, then
              // DocsPlatformOptions keeps it in step with the URL.
              <div
                id={DOCS_VARIANTS_ID}
                data-platforms={platforms.join(" ")}
                data-docs-platform={platforms[0]}
                suppressHydrationWarning
                className="flex w-full flex-1 flex-col"
              >
                <DocsVariantsScript />
                {platforms.includes("react") && (
                  <div
                    data-platform-block="react"
                    className="typeset w-full flex-1 in-data-[docs-platform=react-native]:hidden *:data-[slot=alert]:first:mt-0"
                  >
                    <MDX components={mdxComponents} />
                  </div>
                )}
                {NativeMDX && (
                  <div
                    data-platform-block="react-native"
                    className="typeset hidden w-full flex-1 in-data-[docs-platform=react-native]:block *:data-[slot=alert]:first:mt-0"
                  >
                    <NativeMDX components={nativeMdxComponents} />
                  </div>
                )}
              </div>
            ) : (
              <div className="typeset w-full flex-1 *:data-[slot=alert]:first:mt-0">
                <MDX components={mdxComponents} />
              </div>
            )}
            <nav className="hidden items-center gap-2 sm:flex">
              {neighbours.previous && (
                <Link href={neighbours.previous.url} className={NAV_LINK_CLASS}>
                  <ArrowLeftIcon className="size-4" />
                  {neighbours.previous.title}
                </Link>
              )}
              {neighbours.next && (
                <Link
                  href={neighbours.next.url}
                  className={cn(NAV_LINK_CLASS, "ms-auto")}
                >
                  {neighbours.next.title}
                  <ArrowRightIcon className="size-4" />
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
  "flex size-8 items-center justify-center rounded-lg text-muted-foreground outline-none transition-colors duration-feedback ease-feedback hover:bg-hover hover:text-foreground focus-visible:ring-1 focus-visible:ring-focus-ring [&_svg]:size-4"

const NAV_LINK_CLASS =
  "flex h-9 items-center gap-2 rounded-lg px-3 text-[14px] font-medium text-muted-foreground outline-none transition-colors duration-feedback ease-feedback hover:bg-hover hover:text-foreground focus-visible:ring-1 focus-visible:ring-focus-ring"
