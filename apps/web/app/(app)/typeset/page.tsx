import * as React from "react"
import type { Metadata } from "next"
import Link from "next/link"

import { siteConfig } from "@/lib/config"
import { BookOpenIcon } from "@/lib/site-icons"
import { cn } from "@/lib/utils"
import { buttonVariants } from "@/styles/base-fabricator/ui/button"

import { TypesetPlayground } from "./_components/typeset-playground"

const title = "Typeset"
const description =
  "Pair a heading font with a text font and read them across the type scale, long-form documents and real screens, then install the pairing."

const ogImage = `/og?title=${encodeURIComponent(title)}&description=${encodeURIComponent(description)}`

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/typeset" },
  openGraph: { images: [{ url: ogImage }] },
  twitter: { card: "summary_large_image", images: [{ url: ogImage }] },
}

export default function TypesetPage() {
  return (
    <div className="mx-auto flex w-full max-w-[90rem] flex-1 flex-col gap-8 px-4 pt-8 pb-10 sm:px-8 md:pt-12 lg:px-12">
      <header className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div className="flex flex-col gap-2">
          <h1 className="text-4xl leading-tight font-medium tracking-tight sm:text-5xl">
            Typeset
          </h1>
          <p className="max-w-[38rem] text-[15px] leading-relaxed text-pretty text-muted-foreground">
            Pair a heading font with a text font, and read them in the type
            scale, documents and real screens.
          </p>
        </div>
        <Link
          href="/docs/foundations/typography"
          className={cn(
            buttonVariants({ variant: "ghost" }),
            "-ms-2.5 self-start md:ms-0 md:self-auto"
          )}
        >
          <BookOpenIcon data-icon="inline-start" />
          Typography
        </Link>
      </header>
      {/* The playground reads its pairing and example from the URL. */}
      <React.Suspense fallback={null}>
        <TypesetPlayground siteUrl={siteConfig.url} />
      </React.Suspense>
    </div>
  )
}
