import { SiteFooter } from "@/components/fabricator/site-footer"
import { SiteHeader } from "@/components/fabricator/site-header"
import { SiteMain } from "@/components/fabricator/site-main"

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div
      data-slot="layout"
      className="group/layout relative z-10 flex min-h-svh flex-col bg-background"
    >
      <SiteHeader />
      <SiteMain>{children}</SiteMain>
      <SiteFooter />
    </div>
  )
}
