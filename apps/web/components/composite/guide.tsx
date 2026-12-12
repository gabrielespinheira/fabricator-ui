"use client"

import * as React from "react"
import Link from "next/link"
import { ArrowUpRightIcon, CodeIcon, RotateCcwIcon } from "@fabricator-ui/icons"

import {
  getCompositeSource,
  getCompositeTitle,
  getCompositePath,
  type LessonValues,
  type CompositeSection,
} from "@/lib/composite"
import { lessons } from "@/lib/composite-lessons"
import { Button } from "@/styles/base-fabricator/ui/button"
import {
  Collapsible,
  CollapsibleTrigger,
  CollapsibleContent,
} from "@/styles/base-fabricator/ui/collapsible"

import { LessonControls } from "./lesson-controls"
import { Source, PreviewBoundary } from "./playground"
import { demos } from "./previews"

type PieceId = Exclude<CompositeSection, { id: "examples" }>["items"][number]

export function GuideSection({ id, source }: { id: PieceId; source: string }) {
  const [values, setValues] = React.useState<LessonValues>({})
  const [parameter, setParameter] = React.useState<string>()
  const [version, setVersion] = React.useState(0)
  const [open, setOpen] = React.useState(false)
  const title = getCompositeTitle(id)
  const Demo = demos[id]
  return (
    <section
      id={id}
      aria-labelledby={id + "-title"}
      className="scroll-mt-20 lg:scroll-mt-10"
    >
      <Collapsible open={open} onOpenChange={setOpen}>
        <div className="grid min-w-0 items-center gap-x-10 gap-y-5 md:grid-cols-[minmax(0,0.87fr)_minmax(0,1.13fr)] xl:gap-x-16">
          <div className="min-w-0 md:self-end">
            <h3
              id={id + "-title"}
              className="text-[28px]/tight font-semibold tracking-tight"
            >
              {title}
            </h3>
            <p className="mt-3 text-[15px]/6 text-pretty text-muted-foreground">
              {lessons[id].help}
            </p>
          </div>
          <figure className="min-w-0 overflow-hidden rounded-3xl border border-border md:col-start-2 md:row-span-2 md:row-start-1">
            <div
              data-composite-preview={id}
              className="relative isolate flex h-72 w-full min-w-0 items-center justify-center overflow-hidden p-5 sm:h-80"
            >
              <PreviewBoundary key={version}>
                <Demo {...values} />
              </PreviewBoundary>
            </div>
          </figure>
          <div className="flex min-w-0 flex-col gap-6 md:min-h-29 md:self-start">
            <LessonControls
              options={lessons[id].controls}
              values={values}
              onChange={(next) => {
                setParameter(
                  Object.keys(next).find((key) => next[key] !== values[key])
                )
                setValues(next)
              }}
              stacked
            />
            <div className="flex flex-wrap items-center gap-2">
              <CollapsibleTrigger
                render={<Button variant="outline" size="sm" />}
              >
                <CodeIcon />
                {open ? "Hide code" : "View code"}
              </CollapsibleTrigger>
              <Button
                size="sm"
                variant="ghost"
                nativeButton={false}
                render={<Link href={getCompositePath(id)} prefetch={false} />}
              >
                Reference <ArrowUpRightIcon />
              </Button>
              <Button
                variant="ghost"
                size="icon-sm"
                className="ms-auto pointer-coarse:size-10"
                aria-label={"Reset " + title}
                title="Reset preview"
                onClick={() => {
                  setValues({})
                  setParameter(undefined)
                  setVersion((v) => v + 1)
                }}
              >
                <RotateCcwIcon />
              </Button>
            </div>
          </div>
        </div>
        <CollapsibleContent hiddenUntilFound={false}>
          <div className="mt-5 overflow-hidden rounded-2xl bg-surface-2 shadow-surface-2">
            <Source
              code={getCompositeSource(source, values)}
              id={id}
              parameter={parameter}
            />
          </div>
        </CollapsibleContent>
      </Collapsible>
    </section>
  )
}
