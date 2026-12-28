import * as React from "react"

import { type AuthView } from "@/registry/bases/__base__/blocks/auth-01/lib/auth-model"
import { IconPlaceholder } from "@/app/(create)/components/icon-placeholder"

/** Names each form after its screen. */
export const AUTH_TITLE_ID = "auth-title"

const textLinkClassName =
  "rounded-(--radius-mark) font-medium text-foreground underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"

// A caption-sized link, with a thumb-sized area around it on touch.
export const captionLinkClassName =
  "relative rounded-(--radius-mark) underline-offset-4 outline-none hover:text-foreground hover:underline focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:after:absolute pointer-coarse:after:-inset-x-(--density-8) pointer-coarse:after:-inset-y-(--density-12)"

const footerLinkClassName =
  "rounded-(--radius-mark) py-(--density-8) underline-offset-4 outline-none hover:text-foreground hover:underline focus-visible:ring-2 focus-visible:ring-ring"

/** A link to another screen: a real one, so it can open in a new tab. */
export function AuthLink({
  view,
  className,
  children,
}: {
  view: AuthView
  className?: string
  children: React.ReactNode
}) {
  return (
    <a href={`#${view}`} className={className}>
      {children}
    </a>
  )
}

// Every screen shares this frame: the panel holds the screen, and the shell
// around it the way to the others. The panel starts a share of the window's
// height from the top instead of centring, so the mark, the title and the first
// field keep their place from one screen to the next. A phone has no room for a
// card, so the screen is the panel there, clear of the keyboard.
export function AuthFrame({
  aside,
  children,
}: {
  /** The way to the other screens. */
  aside?: { question: string; label: string; view: AuthView }
  children: React.ReactNode
}) {
  return (
    <div className="flex min-h-svh flex-col bg-surface-0 max-sm:density-spacious">
      <main className="mx-auto w-full max-w-110 flex-1 px-(--density-20) pt-(--density-gap-24) pb-(--density-gap-24) sm:px-(--density-16) sm:pt-[clamp(var(--density-gap-24),11svh,10rem)]">
        <div className="sm:rounded-(--radius-card) sm:bg-muted sm:p-(--density-4)">
          <div className="flex flex-col gap-(--density-gap-24) sm:rounded-(--radius-card-inner) sm:bg-card sm:p-(--density-32) sm:shadow-surface-3">
            {children}
          </div>
          {aside && (
            <p className="py-(--density-16) text-center text-(length:--type-base-size) leading-(--type-base-leading) text-muted-foreground">
              {aside.question}{" "}
              <AuthLink
                view={aside.view}
                className={`py-(--density-12) ${textLinkClassName}`}
              >
                {aside.label}
              </AuthLink>
            </p>
          )}
        </div>
      </main>
      <footer className="flex flex-wrap items-center justify-center gap-x-(--density-gap-20) px-(--density-16) py-(--density-12) text-(length:--type-sm-size) leading-(--type-sm-leading) text-muted-foreground">
        <p>© 2026 Acme Inc</p>
        <nav aria-label="Support" className="flex gap-(--density-gap-20)">
          <a href="/help" className={footerLinkClassName}>
            Help
          </a>
          <a href="/status" className={footerLinkClassName}>
            Status
          </a>
        </nav>
      </footer>
    </div>
  )
}

/** Your product's mark. Swap the icon for your logo. */
function AuthMark() {
  return (
    <a
      href="/"
      aria-label="Acme home"
      className="flex size-(--density-40) items-center justify-center rounded-(--radius-control) bg-primary text-primary-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
    >
      <IconPlaceholder
        lucide="GalleryVerticalEndIcon"
        tabler="IconLayoutRows"
        hugeicons="LayoutBottomIcon"
        phosphor="RowsIcon"
        remixicon="RiGalleryView"
        className="size-(--density-icon-20)"
      />
    </a>
  )
}

export function AuthHeading({
  title,
  aside,
  children,
  headingRef,
}: {
  title: string
  /** Sits on the mark's line, so it never moves what is under it. */
  aside?: React.ReactNode
  /** One line on a phone, about 45 characters, for the same reason. */
  children: React.ReactNode
  headingRef?: React.Ref<HTMLHeadingElement>
}) {
  return (
    <div className="flex flex-col gap-(--density-gap-20)">
      <div className="flex items-center justify-between gap-(--density-16)">
        <AuthMark />
        {aside}
      </div>
      <div className="flex flex-col gap-(--density-4)">
        <h1
          ref={headingRef}
          id={AUTH_TITLE_ID}
          tabIndex={-1}
          className="font-heading text-(length:--type-h1-size) leading-(--type-h1-leading) font-semibold tracking-(--type-h1-tracking) text-balance wrap-anywhere outline-none"
        >
          {title}
        </h1>
        <p className="text-(length:--type-base-size) leading-(--type-base-leading) text-pretty text-muted-foreground">
          {children}
        </p>
      </div>
    </div>
  )
}
