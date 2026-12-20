"use client"

import * as React from "react"
import { parseAsStringLiteral, useQueryStates } from "nuqs"

import { getBlockLayout, getBlockPageRoute } from "@/lib/block-page"
import { useSiteSetting } from "@/lib/site-settings"
import { TYPEFACE_FAMILIES } from "@/lib/site-typefaces"
import { BlockSkeleton } from "@/components/fabricator/block-skeleton"
import { BrowserWindow } from "@/components/fabricator/browser-window"
import { FramePreview } from "@/components/fabricator/frame-preview"
import {
  LookChoices,
  LookField,
} from "@/components/fabricator/look/look-choices"
import { fabricatorBlocks } from "@/registry/fabricator/blocks"
import type { DensityName } from "@/registry/fabricator/density"
import {
  isTypeface,
  TYPEFACE_OPTIONS,
  TYPEFACES,
  type Typeface,
} from "@/registry/fabricator/typeface"
import { Button } from "@/styles/base-fabricator/ui/button"
import { Markdown } from "@/styles/base-fabricator/ui/markdown"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/styles/base-fabricator/ui/select"
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/styles/base-fabricator/ui/tabs"

import { ARTICLE, GUIDE } from "../_lib/documents"
import {
  DOCUMENT_SIZE_VALUES,
  DOCUMENT_SIZES,
  getPairingStyle,
  shufflePairing,
  TYPESET_EXAMPLE_NAMES,
  TYPESET_EXAMPLES,
  type DocumentSize,
  type Pairing,
} from "../_lib/typeset"
import { TypesetCode } from "./typeset-code"
import { TypesetSpecimen } from "./typeset-specimen"
import { useFrameRootStyle } from "./use-frame-root-style"

const parsers = {
  heading: parseAsStringLiteral(TYPEFACES),
  body: parseAsStringLiteral(TYPEFACES),
  size: parseAsStringLiteral(DOCUMENT_SIZE_VALUES).withDefault("default"),
  example: parseAsStringLiteral(TYPESET_EXAMPLE_NAMES).withDefault("specimen"),
}

const DOCUMENTS: Record<string, string> = { article: ARTICLE, guide: GUIDE }

// Each face named beside a sample in that face, two to a row.
const FACE_CHOICES = TYPEFACE_OPTIONS.map(({ value, label }) => ({
  value,
  label,
  preview: (
    <span
      aria-hidden="true"
      className="shrink-0 text-[15px] leading-none font-semibold"
      style={{ fontFamily: TYPEFACE_FAMILIES[value] }}
    >
      Ag
    </span>
  ),
}))

const DENSITY_CHOICES = [
  { value: "compact", label: "Compact" },
  { value: "default", label: "Default" },
  { value: "spacious", label: "Spacious" },
] as const

/**
 * A face for headings or text: all four in view from small tablets up, a
 * select on phones, so the preview starts near the top of the screen.
 */
function FaceField({
  label,
  value,
  onValueChange,
}: {
  label: string
  value: Typeface
  onValueChange: (value: Typeface) => void
}) {
  return (
    <LookField label={label}>
      <LookChoices
        label={label}
        layout="inline"
        className="grid-cols-2 max-sm:hidden"
        itemClassName="justify-start px-2.5"
        value={value}
        onValueChange={onValueChange}
        options={FACE_CHOICES}
      />
      <Select
        items={TYPEFACE_OPTIONS}
        value={value}
        onValueChange={(next) => {
          if (isTypeface(next)) onValueChange(next)
        }}
      >
        <SelectTrigger aria-label={label} className="w-full sm:hidden">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectGroup>
            {TYPEFACE_OPTIONS.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                <span style={{ fontFamily: TYPEFACE_FAMILIES[option.value] }}>
                  {option.label}
                </span>
              </SelectItem>
            ))}
          </SelectGroup>
        </SelectContent>
      </Select>
    </LookField>
  )
}

/** A page of the preview drawn in the pairing, on its own stage. */
function Sheet({
  pairing,
  density,
  children,
}: {
  pairing: Pairing
  density: DensityName
  children: React.ReactNode
}) {
  return (
    <div
      data-density={density}
      style={getPairingStyle(pairing) as React.CSSProperties}
      className="rounded-3xl bg-surface-2 px-5 py-8 font-sans text-foreground shadow-surface-2 sm:px-10 sm:py-12"
    >
      <div className="mx-auto max-w-[48rem]">{children}</div>
    </div>
  )
}

/** A block in a window, at a desktop's width, drawn in the pairing. */
function Screen({ block, pairing }: { block: string; pairing: Pairing }) {
  const ref = React.useRef<HTMLDivElement>(null)
  const [frameKey, setFrameKey] = React.useState(0)
  const declaration = fabricatorBlocks.find(({ name }) => name === block)
  const src = `/view/base-fabricator/${block}`
  useFrameRootStyle(ref, getPairingStyle(pairing))

  return (
    <BrowserWindow
      path={getBlockPageRoute(declaration?.files ?? [])}
      href={src}
      onReload={() => setFrameKey((key) => key + 1)}
    >
      <div
        ref={ref}
        className="h-[min(46rem,calc(100svh-12rem))] min-h-[30rem]"
      >
        <FramePreview
          key={`${src}-${frameKey}`}
          src={src}
          title={`${declaration?.title ?? block} block`}
          minWidth={1024}
          scaleFrom={640}
          placeholder={
            <BlockSkeleton
              layout={getBlockLayout(declaration?.categories ?? [])}
            />
          }
        />
      </div>
    </BrowserWindow>
  )
}

/**
 * Pick a heading face and a text face, then read them across the scale, two
 * documents and four real screens. The pairing, the document size and the
 * example are URL state, so a link shares them; density is the site's own
 * setting, which the screens follow. With no pairing in the URL, both faces
 * start on the site's font.
 */
export function TypesetPlayground({ siteUrl }: { siteUrl: string }) {
  const [query, setQuery] = useQueryStates(parsers)
  const [siteFont] = useSiteSetting("font")
  const [density, setDensity] = useSiteSetting("density")
  const pairing: Pairing = {
    heading: query.heading ?? siteFont,
    body: query.body ?? siteFont,
  }
  const usesSystem = pairing.heading === "sf-pro" || pairing.body === "sf-pro"

  return (
    <div className="grid gap-8 lg:grid-cols-[16rem_minmax(0,1fr)] lg:gap-10">
      <section
        aria-label="Type"
        className="grid grid-cols-2 content-start gap-x-3 gap-y-5 sm:gap-x-8 sm:gap-y-6 lg:sticky lg:top-[calc(var(--header-height)+1.5rem)] lg:grid-cols-1 lg:self-start"
      >
        <FaceField
          label="Headings"
          value={pairing.heading}
          onValueChange={(heading) => void setQuery({ heading })}
        />
        <FaceField
          label="Text"
          value={pairing.body}
          onValueChange={(body) => void setQuery({ body })}
        />
        {usesSystem ? (
          <p className="col-span-2 text-[13px] text-pretty text-muted-foreground lg:col-span-1 lg:-mt-3">
            SF Pro is Apple’s system font. Other systems show Inter, here and in
            your project.
          </p>
        ) : null}
        <div className="col-span-2 sm:col-span-1">
          <LookField label="Density">
            <LookChoices
              label="Density"
              layout="inline"
              className="grid-cols-3"
              value={density}
              onValueChange={setDensity}
              options={DENSITY_CHOICES}
            />
          </LookField>
        </div>
        <div className="col-span-2 sm:col-span-1">
          <LookField label="Document size">
            <LookChoices
              label="Document size"
              layout="inline"
              className="grid-cols-3"
              value={query.size}
              onValueChange={(size: DocumentSize) => void setQuery({ size })}
              options={DOCUMENT_SIZES}
            />
          </LookField>
        </div>
      </section>

      <Tabs
        value={query.example}
        onValueChange={(value) => {
          const example = TYPESET_EXAMPLE_NAMES.find((name) => name === value)
          if (example) void setQuery({ example })
        }}
        className="min-w-0 gap-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <TabsList aria-label="Examples">
            {TYPESET_EXAMPLES.map(({ name, label }) => (
              <TabsTrigger key={name} value={name}>
                {label}
              </TabsTrigger>
            ))}
          </TabsList>
          <div className="flex gap-2">
            <Button
              variant="ghost"
              onClick={() => void setQuery(shufflePairing(pairing))}
            >
              Shuffle
            </Button>
            <TypesetCode pairing={pairing} siteUrl={siteUrl} />
          </div>
        </div>
        {TYPESET_EXAMPLES.map((example) => (
          <TabsContent key={example.name} value={example.name}>
            {example.name !== query.example ? null : example.kind ===
              "screen" ? (
              <Screen block={example.block} pairing={pairing} />
            ) : (
              <Sheet pairing={pairing} density={density}>
                {example.kind === "specimen" ? (
                  <TypesetSpecimen pairing={pairing} density={density} />
                ) : (
                  // About 65 characters a line, at any size.
                  <Markdown size={query.size} className="mx-auto max-w-[36em]">
                    {DOCUMENTS[example.name]}
                  </Markdown>
                )}
              </Sheet>
            )}
          </TabsContent>
        ))}
      </Tabs>
    </div>
  )
}
