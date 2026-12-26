import { AlderLogo } from "@/registry/bases/__base__/blocks/landing-02/components/alder-logo"
import { NAV_LINKS } from "@/registry/bases/__base__/blocks/landing-02/lib/alder-data"
import { Button } from "@/registry/bases/__base__/ui/button"

export function AlderHeader() {
  return (
    <header className="mx-auto flex h-[4.5rem] w-full max-w-[1400px] items-center gap-(--density-gap-8) px-5 sm:px-8">
      <a
        href="#top"
        aria-label="Alder home"
        className="rounded-(--radius-control) outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <AlderLogo />
      </a>
      <nav aria-label="Main" className="mx-auto hidden md:flex">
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
        render={<a href="#log-in" />}
        className="max-md:ms-auto"
      >
        Log in
      </Button>
      <Button nativeButton={false} render={<a href="#plans" />}>
        Open account
      </Button>
    </header>
  )
}
