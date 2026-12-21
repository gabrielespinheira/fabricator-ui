"use client"

import * as React from "react"
import Link from "next/link"

import {
  LookColourFields,
  LookColourPlaceholder,
} from "@/components/fabricator/look/look-colour"
import { LookMotionFields } from "@/components/fabricator/look/look-motion"
import { LookShapeFields } from "@/components/fabricator/look/look-shape"
import { FontField } from "@/components/fabricator/look/look-type"
import { useHydrated } from "@/components/fabricator/site-settings"

import { StepFooter } from "./step-parts"

const LINK_CLASS =
  "rounded-sm text-foreground underline underline-offset-4 outline-none hover:text-foreground/80 focus-visible:ring-1 focus-visible:ring-focus-ring"

/** A titled card of look fields. */
function LookSection({
  title,
  children,
}: {
  title: string
  children: React.ReactNode
}) {
  const id = React.useId()
  return (
    <section
      aria-labelledby={id}
      className="flex flex-col gap-4 rounded-2xl bg-surface-3 p-4 shadow-surface-1 dark:bg-surface-2 dark:shadow-surface-2"
    >
      <h2 id={id} className="text-[14px] font-medium">
        {title}
      </h2>
      {children}
    </section>
  )
}

/**
 * The Make it yours settings. They are the site's own, so the whole site
 * follows them.
 */
export function LookControls({
  isPackage,
  onBack,
  onNext,
}: {
  isPackage: boolean
  onBack: () => void
  onNext: () => void
}) {
  // The settings live in localStorage: draw placeholders until hydrated.
  const isHydrated = useHydrated()

  return (
    <div className="flex flex-col gap-4">
      <p className="text-[13px] leading-relaxed text-muted-foreground">
        The whole site follows as you change it.
      </p>
      <LookSection title="Colour">
        {isHydrated ? <LookColourFields /> : <LookColourPlaceholder />}
      </LookSection>
      <LookSection title="Type">
        <FontField />
      </LookSection>
      <div className="grid gap-4 md:grid-cols-2">
        <LookSection title="Shape">
          <LookShapeFields isIconsHidden={isPackage} />
        </LookSection>
        <LookSection title="Motion">
          <LookMotionFields isSourceOnlyHidden={isPackage} />
        </LookSection>
      </div>
      <p className="text-[13px] leading-relaxed text-muted-foreground">
        Want more control? Set every colour role and the surface tint on{" "}
        <Link href="/docs/foundations/colors" className={LINK_CLASS}>
          Colors
        </Link>
        . They carry over here. Pair a heading font with your text font on{" "}
        <Link href="/typeset" className={LINK_CLASS}>
          Typeset
        </Link>
        .
      </p>
      <StepFooter onBack={onBack} onNext={onNext} nextLabel="Next: App Shell" />
    </div>
  )
}
