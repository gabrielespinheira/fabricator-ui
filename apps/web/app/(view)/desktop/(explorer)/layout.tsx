import * as React from "react"
import type { Metadata } from "next"

import { getChangelogReleases } from "@/lib/changelog-releases"
import { getComponentGroup } from "@/lib/component-groups"
import { getComponentPages } from "@/lib/component-pages"
import { getNewIconKeys } from "@/lib/release-badges"

import { ExplorerLoader } from "../_components/explorer-loader"
import { APP_BLOCKS } from "../_lib/app-blocks"

export const metadata: Metadata = {
  title: "Desktop example",
  description:
    "Every Fabricator UI component and its documentation in a desktop window.",
  robots: { index: false },
}

export default async function DesktopLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const newIcons = getNewIconKeys(getChangelogReleases())
  const components = getComponentPages().map((page) => {
    const slug = page.slugs.at(-1) ?? ""
    return {
      slug,
      title: page.data.title,
      group: getComponentGroup(slug),
      toc: page.data.toc,
    }
  })

  return (
    <ExplorerLoader
      components={components}
      blocks={APP_BLOCKS}
      newIcons={newIcons}
    >
      {children}
    </ExplorerLoader>
  )
}
