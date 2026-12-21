import * as React from "react"
import { usePathname } from "next/navigation"
import { renderToStaticMarkup } from "react-dom/server"
import { expect, it, vi } from "vitest"

import { DocsAppShell } from "./docs-app-shell"

vi.mock("next/navigation", () => ({
  usePathname: vi.fn(),
  useRouter: () => ({ push: vi.fn() }),
  useSearchParams: () => {
    // Suspense suspends on a thrown promise; this one never settles.
    // eslint-disable-next-line @typescript-eslint/only-throw-error
    throw new Promise(() => {})
  },
}))

it.each([
  ["/docs/components/button", "md"],
  ["/docs/components/kanban", "lg"],
])(
  "renders navigation and sizes %s before URL options load",
  (pathname, size) => {
    vi.mocked(usePathname).mockReturnValue(pathname)
    const html = renderToStaticMarkup(
      <React.Suspense fallback={null}>
        <DocsAppShell pages={[]} tree={{ name: "Docs", children: [] }}>
          Article
        </DocsAppShell>
      </React.Suspense>
    )

    expect(html).toContain('data-slot="app-shell-header"')
    expect(html).toContain('data-slot="sidebar"')
    // The docs build their sidebar rows from Sidebar parts, so the rows
    // follow the component when it changes.
    expect(html).toMatch(
      /<button[^>]*data-sidebar="menu-button"[^>]*>(?:(?!<\/button>).)*Search/
    )
    expect(html).toContain(`data-content-size="${size}"`)
    expect(html).toContain("Article")
  }
)
