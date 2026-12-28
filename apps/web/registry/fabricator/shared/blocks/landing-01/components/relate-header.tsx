import { RelateLogo } from "@/registry/bases/__base__/blocks/landing-01/components/relate-logo"
import { NAV_LINKS } from "@/registry/bases/__base__/blocks/landing-01/lib/relate-data"
import { Button } from "@/registry/bases/__base__/ui/button"

export function RelateHeader() {
  return (
    <header className="sticky-fade-b sticky top-0 z-40 bg-background">
      <div className="mx-auto flex h-16 w-full max-w-6xl items-center gap-(--density-gap-8) px-5 sm:px-6">
        <a
          href="#top"
          aria-label="Relate home"
          className="me-6 rounded-(--radius-control) outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <RelateLogo />
        </a>
        <nav aria-label="Main" className="me-auto hidden md:flex">
          {NAV_LINKS.map(({ label, href }) => (
            <Button
              key={href}
              variant="ghost"
              nativeButton={false}
              render={<a href={href} />}
            >
              {label}
            </Button>
          ))}
        </nav>
        <Button
          variant="ghost"
          nativeButton={false}
          render={<a href="#sign-in" />}
          className="ms-auto md:ms-0"
        >
          Sign in
        </Button>
        <Button nativeButton={false} render={<a href="#pricing" />}>
          Start free
        </Button>
      </div>
    </header>
  )
}
