"use client"

import { useSelectedLayoutSegments } from "next/navigation"

export function SiteMain({ children }: { children: React.ReactNode }) {
  // The docs shell already renders the page's main landmark.
  const [section, page] = useSelectedLayoutSegments()
  const hasDocsShell =
    section === "docs" || (section === "composite" && page === "docs")
  const Container = hasDocsShell ? "div" : "main"
  return (
    <Container className="flex min-h-0 flex-1 flex-col">{children}</Container>
  )
}
