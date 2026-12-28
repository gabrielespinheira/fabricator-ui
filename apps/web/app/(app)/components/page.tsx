import * as React from "react"
import { type Metadata } from "next"

import { source } from "@/lib/source"

import {
  ComponentsGallery,
  ComponentsGalleryView,
} from "./_components/components-gallery"
import { ALL_COMPONENTS } from "./_lib/gallery"

const title = "Components"
const description =
  "Every Fabricator UI component as a live demo. Open one to change its props, copy its code and install it as a package."

const ogImage = `/og?title=${encodeURIComponent(title)}&description=${encodeURIComponent(description)}`

const DOCS_PREFIX = "/docs/components/"

// The docs page's description for each component, shown in its dialog.
function getDescriptions(): Record<string, string> {
  return Object.fromEntries(
    source.getPages().flatMap((page) => {
      if (!page.url.startsWith(DOCS_PREFIX)) return []
      const { description } = page.data
      if (!description) return []
      return [[page.url.slice(DOCS_PREFIX.length), description]]
    })
  )
}

export const dynamic = "force-static"
export const revalidate = false

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/components" },
  openGraph: { images: [{ url: ogImage }] },
  twitter: { card: "summary_large_image", images: [{ url: ogImage }] },
}

export default function ComponentsPage() {
  return (
    <div className="flex flex-1 flex-col">
      <section className="flex flex-col items-center gap-5 px-4 pt-14 pb-10 text-center sm:pt-16">
        <h1 className="text-5xl leading-[1.06] font-medium tracking-[calc(var(--font-tracking,1)*-0.022em)] text-balance sm:text-6xl">
          Components
        </h1>
        <p className="max-w-[560px] text-[15px] leading-normal text-balance text-muted-foreground">
          Try each one in place. Open a card to change its props, copy its code
          and add it to your app.
        </p>
      </section>
      <div className="mx-auto w-full max-w-[1440px] px-3 pb-24 sm:px-4">
        {/* The gallery reads its filter and open component from the URL. */}
        <React.Suspense
          fallback={<ComponentsGalleryView filter={ALL_COMPONENTS} />}
        >
          <ComponentsGallery descriptions={getDescriptions()} />
        </React.Suspense>
      </div>
    </div>
  )
}
