"use client"

import { useSelectedLayoutSegment } from "next/navigation"

export function SiteMain({ children }: { children: React.ReactNode }) {
  // The docs shell already renders the page's main landmark.
  const Container = useSelectedLayoutSegment() === "docs" ? "div" : "main"
  return (
    <Container className="flex min-h-0 flex-1 flex-col">{children}</Container>
  )
}
