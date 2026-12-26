import {
  RelateLogo,
  RelateMark,
} from "@/registry/bases/__base__/blocks/landing-01/components/relate-logo"
import { NAV_LINKS } from "@/registry/bases/__base__/blocks/landing-01/lib/relate-data"
import { Button } from "@/registry/bases/__base__/ui/button"

export function RelateClosing() {
  return (
    <section
      id="start"
      aria-labelledby="start-title"
      className="mx-auto w-full max-w-[1320px] px-3 pt-8 sm:px-6"
    >
      <div className="relative isolate flex flex-col items-center gap-(--density-gap-32) overflow-hidden rounded-(--radius-card) bg-(--relate-blue) px-6 py-20 text-center text-white sm:py-28">
        <RelateMark className="absolute -end-24 -bottom-32 -z-10 size-[30rem] text-white/10" />
        <h2
          id="start-title"
          className="max-w-[16ch] text-[40px] leading-none font-semibold tracking-[-0.04em] text-balance sm:text-[64px]"
        >
          Put everyone in the same conversation
        </h2>
        <p className="max-w-[32rem] text-[17px] leading-relaxed text-pretty text-white/85">
          Import your contacts, invite your team and answer your first customer
          today.
        </p>
        <Button
          size="lg"
          nativeButton={false}
          render={<a href="#pricing" />}
          className="bg-white text-[oklch(0.3_0.12_262)] hover:bg-white/90 active:bg-white/80"
        >
          Start free for 14 days
        </Button>
      </div>
    </section>
  )
}

export function RelateFooter() {
  return (
    <footer className="mx-auto flex w-full max-w-6xl flex-wrap items-center gap-x-(--density-gap-24) gap-y-(--density-gap-16) px-5 py-12 sm:px-6">
      <RelateLogo />
      <nav
        aria-label="Footer"
        className="flex flex-wrap gap-x-(--density-gap-20) gap-y-(--density-gap-8)"
      >
        {[
          ...NAV_LINKS,
          { label: "Security", href: "#security" },
          { label: "Privacy", href: "#privacy" },
        ].map(({ label, href }) => (
          <a
            key={href}
            href={href}
            className="rounded-(--radius-mark) py-1 text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
          >
            {label}
          </a>
        ))}
      </nav>
      <p className="ms-auto text-muted-foreground">© 2026 Relate</p>
    </footer>
  )
}
