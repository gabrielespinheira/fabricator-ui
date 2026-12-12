import { Suspense } from "react"
import type { Metadata } from "next"
import Link from "next/link"
import { ArrowUpRightIcon, BookOpenIcon } from "@fabricator-ui/icons"

import { compositeRoot, compositeSections } from "@/lib/composite"
import { Contents } from "@/components/composite/contents"
import { Examples, Example } from "@/components/composite/explorer"
import { GuideSection } from "@/components/composite/guide"
import { readLesson } from "@/components/composite/lesson"
import { Button } from "@/styles/base-fabricator/ui/button"

const title = "Composite"
const description =
  "Build custom interfaces with seven Primitives and ten Traits. Try each piece, change its properties and copy the code."
const ogImage =
  "/og?title=" + title + "&description=" + encodeURIComponent(description)
export const dynamic = "force-static"
export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/composite" },
  openGraph: { images: [{ url: ogImage }] },
  twitter: { card: "summary_large_image", images: [{ url: ogImage }] },
}

export default async function CompositePage() {
  const [primitives, traits, examples] = compositeSections
  const sources = Object.fromEntries(
    await Promise.all(
      compositeSections.flatMap((section) =>
        section.items.map(async (id) => [id, await readLesson(id)] as const)
      )
    )
  )
  const studies = Object.fromEntries(
    examples.items.map((id) => [id, sources[id]])
  )
  return (
    <div className="mx-auto w-full max-w-[76rem] px-4 pb-24 sm:px-8">
      <header className="grid grid-cols-[1fr_auto] items-center gap-x-5 gap-y-3 pt-6 pb-3 sm:pt-14 lg:pb-16">
        <h1 className="text-4xl font-medium tracking-tight sm:text-5xl">
          Composite
        </h1>
        <p className="col-span-2 row-start-2 max-w-[36rem] text-base/7 text-pretty text-muted-foreground sm:text-lg/7 md:col-span-1">
          Primitives give your interface its structure. Traits add interactions
          like dragging, sorting and resizing.
        </p>
        <Button
          className="col-start-2 row-start-1 whitespace-nowrap md:row-span-2"
          variant="outline"
          nativeButton={false}
          render={<Link href={compositeRoot} />}
        >
          <BookOpenIcon />
          <span className="sm:hidden">Docs</span>
          <span className="hidden sm:inline">Read the docs</span>
          <ArrowUpRightIcon className="hidden sm:inline" />
        </Button>
      </header>
      <div className="grid min-w-0 gap-6 lg:grid-cols-[10rem_minmax(0,1fr)] lg:gap-16">
        <Contents />
        <div className="flex min-w-0 flex-col gap-24">
          {[primitives, traits].map((group) => (
            <section
              key={group.id}
              id={group.id}
              aria-labelledby={group.id + "-title"}
              className="flex min-w-0 scroll-mt-20 flex-col gap-16 md:gap-20"
            >
              <h2 className="sr-only" id={group.id + "-title"}>
                {group.label}
              </h2>
              {group.items.map((id) => (
                <GuideSection key={id} id={id} source={sources[id]} />
              ))}
            </section>
          ))}
          <section className="min-w-0 scroll-mt-20" id="examples">
            <h2 className="text-4xl font-medium tracking-tight">Examples</h2>
            <p className="mt-3 max-w-xl text-pretty text-muted-foreground">
              See how the pieces fit together. Compare each study with the
              original Fabricator UI component or{" "}
              <Link
                className="underline underline-offset-4"
                href="/composite?example=drawer#examples"
              >
                build the drawer step by step
              </Link>
              .
            </p>
            <Suspense fallback={<Example sources={studies} />}>
              <Examples sources={studies} />
            </Suspense>
          </section>
        </div>
      </div>
    </div>
  )
}
