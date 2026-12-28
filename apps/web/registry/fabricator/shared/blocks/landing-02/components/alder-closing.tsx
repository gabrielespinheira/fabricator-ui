import {
  AlderLogo,
  AlderMark,
} from "@/registry/bases/__base__/blocks/landing-02/components/alder-logo"
import { NAV_LINKS } from "@/registry/bases/__base__/blocks/landing-02/lib/alder-data"
import { Button } from "@/registry/bases/__base__/ui/button"

export function AlderClosing() {
  return (
    <section
      aria-labelledby="closing-title"
      className="mx-auto w-full max-w-[1400px] px-3 sm:px-4"
    >
      <div className="relative isolate overflow-hidden rounded-(--radius-card) bg-(--alder-lime) text-[oklch(0.24_0.05_162)]">
        <AlderMark className="absolute -end-[8%] -bottom-[46%] -z-10 w-[56%] min-w-[24rem] opacity-[0.09]" />
        <div className="mx-auto flex w-full max-w-6xl flex-col items-start gap-(--density-gap-32) px-5 py-20 sm:px-6 sm:py-32">
          <h2
            id="closing-title"
            className="max-w-[11ch] text-[48px] leading-[0.94] font-medium tracking-[-0.055em] sm:text-[88px]"
          >
            Five minutes and an ID card
          </h2>
          <Button
            size="lg"
            nativeButton={false}
            render={<a href="#plans" />}
            className="bg-[oklch(0.24_0.05_162)] text-white hover:bg-[oklch(0.24_0.05_162)]/90 active:bg-[oklch(0.24_0.05_162)]/80"
          >
            Open an account
          </Button>
        </div>
      </div>
    </section>
  )
}

export function AlderFooter() {
  return (
    <footer className="mx-auto flex w-full max-w-6xl flex-col gap-(--density-gap-32) px-5 py-14 sm:px-6">
      <div className="flex flex-wrap items-center gap-x-(--density-gap-32) gap-y-(--density-gap-16)">
        <AlderLogo />
        <nav
          aria-label="Footer"
          className="flex flex-wrap gap-x-(--density-gap-20) gap-y-(--density-gap-8)"
        >
          {[
            ...NAV_LINKS,
            { label: "Fees", href: "#fees" },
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
      </div>
      <p className="max-w-2xl type-sm text-pretty text-muted-foreground">
        © 2026 Alder. Alder is a made-up bank for this example. Its rates, fees
        and terms are samples, not an offer.
      </p>
    </footer>
  )
}
