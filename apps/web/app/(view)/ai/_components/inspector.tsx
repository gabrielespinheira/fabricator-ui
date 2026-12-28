"use client"

import * as React from "react"
import Link from "next/link"
import {
  ArrowUpRightIcon,
  ChevronRightIcon,
  MousePointerClickIcon,
  XIcon,
} from "@fabricator-ui/icons"
import { cn } from "cn"
import { createPortal } from "react-dom"

import { Button } from "@/styles/base-fabricator/ui/button"
import { Label } from "@/styles/base-fabricator/ui/label"
import {
  RadioGroup,
  RadioGroupItem,
} from "@/styles/base-fabricator/ui/radio-group"
import { Switch } from "@/styles/base-fabricator/ui/switch"
import {
  SyntaxHighlight,
  SyntaxHighlightContent,
  SyntaxHighlightCopy,
  SyntaxHighlightHeader,
  SyntaxHighlightIcon,
  SyntaxHighlightTitle,
} from "@/styles/base-fabricator/ui/syntax-highlight"
import { Tabs, TabsList, TabsTrigger } from "@/styles/base-fabricator/ui/tabs"

import {
  ANATOMY,
  type AnatomyNode,
  getAnatomyPart,
  getAnatomyPath,
  readAnatomy,
} from "../_lib/anatomy"
import { getChangedLines, type LessonFile } from "../_lib/lesson-code"
import {
  COMPONENT_LAYERS,
  type LessonId,
  type LessonOption,
  LESSONS,
} from "../_lib/lessons"

type Options = Record<string, unknown>

export function getLesson(id: LessonId) {
  return LESSONS.find((lesson) => lesson.id === id)!
}

// ── Reading the page ────────────────────────────────────────────────────────

/** The app's parts as the page nests them, read again as the page changes. */
export function useAnatomy(
  root: Element | null,
  skip: Element | null
): AnatomyNode[] {
  const [tree, setTree] = React.useState<AnatomyNode[]>([])
  React.useEffect(() => {
    if (!root) return
    let timer = 0
    const read = () => {
      window.clearTimeout(timer)
      timer = window.setTimeout(() => setTree(readAnatomy(root, skip)), 150)
    }
    read()
    const observer = new MutationObserver((records) => {
      // The inspector's own updates don't change the app's structure.
      if (records.every((record) => skip?.contains(record.target))) return
      read()
    })
    observer.observe(root, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["data-slot", "aria-label"],
    })
    return () => {
      observer.disconnect()
      window.clearTimeout(timer)
    }
  }, [root, skip])
  return tree
}

export function flattenAnatomy(nodes: readonly AnatomyNode[]): AnatomyNode[] {
  return nodes.flatMap((node) => [node, ...flattenAnatomy(node.children)])
}

// ── The overlay ─────────────────────────────────────────────────────────────

export type OverlayItem = {
  key: string
  element: Element
  label: string
  tone: "landmark" | "hover" | "selected"
}

const TONES: Record<OverlayItem["tone"], { box: string; tag: string }> = {
  landmark: {
    box: "outline-1 outline-dashed outline-foreground/25",
    tag: "bg-surface-5 text-muted-foreground shadow-surface-2",
  },
  hover: {
    box: "outline-2 outline-primary-mark bg-primary/5",
    tag: "bg-primary text-primary-foreground",
  },
  selected: {
    box: "outline-2 outline-primary-mark",
    tag: "bg-primary text-primary-foreground",
  },
}

/**
 * Outlines and names parts over the page. One frame loop places every box
 * from its element's rect, clipped to the scroller it sits in, so boxes
 * follow a streaming reply without a render per frame.
 */
export function InspectOverlay({
  items,
  bounds,
}: {
  items: readonly OverlayItem[]
  bounds: Element | null
}) {
  const boxes = React.useRef(new Map<string, HTMLDivElement>())
  const [isMounted, setMounted] = React.useState(false)
  React.useEffect(() => setMounted(true), [])

  React.useEffect(() => {
    if (items.length === 0) return
    let frame = 0
    const tick = () => {
      const outer = bounds?.getBoundingClientRect()
      for (const item of items) {
        const box = boxes.current.get(item.key)
        if (!box) continue
        const rect = item.element.getBoundingClientRect()
        const scroller = item.element.closest(
          '[data-slot="message-scroller-viewport"]'
        )
        const clip = scroller?.getBoundingClientRect() ?? outer
        const top = Math.max(rect.top, clip?.top ?? rect.top)
        const bottom = Math.min(rect.bottom, clip?.bottom ?? rect.bottom)
        const left = Math.max(rect.left, outer?.left ?? rect.left)
        const right = Math.min(rect.right, outer?.right ?? rect.right)
        const isVisible =
          item.element.isConnected && bottom - top > 2 && right - left > 2
        box.style.opacity = isVisible ? "1" : "0"
        if (!isVisible) continue
        box.style.transform = `translate(${left}px, ${top}px)`
        box.style.width = `${right - left}px`
        box.style.height = `${bottom - top}px`
        // The name sits above the box, or inside when there's no room.
        if (top - (clip?.top ?? 0) < 20) box.dataset.inside = ""
        else delete box.dataset.inside
      }
      frame = requestAnimationFrame(tick)
    }
    tick()
    return () => cancelAnimationFrame(frame)
  }, [items, bounds])

  if (!isMounted) return null
  return createPortal(
    <div aria-hidden className="pointer-events-none fixed inset-0 z-40">
      {items.map((item) => (
        <div
          key={item.key}
          ref={(node) => {
            if (node) boxes.current.set(item.key, node)
            else boxes.current.delete(item.key)
          }}
          className={cn(
            "group/box absolute top-0 left-0 rounded-[6px] opacity-0",
            TONES[item.tone].box
          )}
        >
          <span
            className={cn(
              "absolute bottom-full left-0 mb-1 rounded-[5px] px-1.5 py-0.5 font-mono text-[11px] leading-none font-medium whitespace-nowrap group-data-inside/box:top-1 group-data-inside/box:bottom-auto group-data-inside/box:left-1 group-data-inside/box:mb-0",
              TONES[item.tone].tag
            )}
          >
            {item.label}
          </span>
        </div>
      ))}
    </div>,
    document.body
  )
}

// ── Structure ───────────────────────────────────────────────────────────────

function TreeRows({
  nodes,
  selected,
  onSelect,
  onPreview,
}: {
  nodes: readonly AnatomyNode[]
  selected: Element | null
  onSelect: (element: Element) => void
  onPreview: (element: Element | null) => void
}) {
  return (
    <ul className="flex flex-col">
      {nodes.map((node) => (
        <li key={node.key}>
          <button
            type="button"
            aria-current={node.element === selected ? "true" : undefined}
            onClick={() => onSelect(node.element)}
            onPointerEnter={() => onPreview(node.element)}
            onPointerLeave={() => onPreview(null)}
            onFocus={() => onPreview(node.element)}
            onBlur={() => onPreview(null)}
            className="flex w-full min-w-0 items-baseline gap-2 rounded-md px-2 py-1 text-start outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-focus-ring aria-current:bg-primary/10 aria-current:text-primary-text"
          >
            <span className="shrink-0 font-mono text-[12.5px]">
              {node.part.name}
            </span>
            {node.hint ? (
              <span className="min-w-0 truncate text-[12px] text-muted-foreground">
                {node.hint}
              </span>
            ) : null}
          </button>
          {node.children.length > 0 ? (
            <div className="ms-3 border-s border-border ps-1">
              <TreeRows
                nodes={node.children}
                selected={selected}
                onSelect={onSelect}
                onPreview={onPreview}
              />
            </div>
          ) : null}
        </li>
      ))}
    </ul>
  )
}

export function StructureView({
  tree,
  selected,
  isInspecting,
  onInspect,
  onSelect,
  onPreview,
}: {
  tree: readonly AnatomyNode[]
  selected: Element | null
  isInspecting: boolean
  onInspect: () => void
  onSelect: (element: Element) => void
  onPreview: (element: Element | null) => void
}) {
  return (
    <div className="flex flex-col gap-4 p-4">
      <div className="flex flex-col gap-2 rounded-xl bg-muted/60 p-3">
        <p className="text-[13px] leading-relaxed text-pretty">
          This whole app is Fabricator UI. Turn on Inspect and point at anything
          to see its name; click it for its props and code. Each chat in the
          sidebar plays a different part of a reply.
        </p>
        <Button
          size="sm"
          variant={isInspecting ? "secondary" : "default"}
          className="self-start"
          onClick={onInspect}
        >
          <MousePointerClickIcon data-icon="inline-start" />
          {isInspecting ? "Stop inspecting" : "Inspect the app"}
        </Button>
      </div>
      <nav aria-label="The app's parts">
        <TreeRows
          nodes={tree}
          selected={selected}
          onSelect={onSelect}
          onPreview={onPreview}
        />
      </nav>
      <section
        aria-labelledby="inspector-all"
        className="flex flex-col gap-3 border-t border-border pt-4"
      >
        <h2 id="inspector-all" className="text-[13px] font-semibold">
          Every AI component
        </h2>
        {COMPONENT_LAYERS.map((layer) => (
          <div key={layer.name} className="flex flex-col gap-1">
            <p className="text-[12px] text-muted-foreground">
              <span className="font-medium text-foreground">{layer.name}.</span>{" "}
              {layer.description}
            </p>
            <ul className="flex flex-wrap gap-x-3 gap-y-1">
              {layer.parts.map((part) => (
                <li key={part.name}>
                  <Link
                    href={part.href}
                    className="rounded text-[13px] outline-none hover:underline focus-visible:ring-2 focus-visible:ring-focus-ring"
                  >
                    {part.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </section>
    </div>
  )
}

// ── Props ───────────────────────────────────────────────────────────────────

function OptionControl({
  lessonId,
  option,
  options,
  onChange,
}: {
  lessonId: string
  option: LessonOption
  options: Options
  onChange: (id: string, value: unknown) => void
}) {
  const id = `inspector-${lessonId}-${option.id}`
  const isAvailable = option.isAvailable?.(options) ?? true
  if (option.type === "switch") {
    return (
      <div className="flex items-center justify-between gap-3">
        <Label htmlFor={id} className={isAvailable ? undefined : "opacity-50"}>
          {option.label}
        </Label>
        <Switch
          id={id}
          size="sm"
          checked={Boolean(options[option.id])}
          disabled={!isAvailable}
          onCheckedChange={(checked) => onChange(option.id, checked)}
        />
      </div>
    )
  }
  const value = String(options[option.id])
  const label = (
    <span
      id={`${id}-label`}
      className={cn(
        "text-(length:--type-sm-size) font-medium",
        !isAvailable && "opacity-50"
      )}
    >
      {option.label}
    </span>
  )
  if (option.choices.length > 3) {
    return (
      <div className="flex flex-col gap-2">
        {label}
        <RadioGroup
          aria-labelledby={`${id}-label`}
          value={value}
          onValueChange={(next) => onChange(option.id, String(next))}
          disabled={!isAvailable}
          className="gap-2"
        >
          {option.choices.map((choice) => (
            <Label
              key={choice.value}
              className="flex items-center gap-2 font-normal"
            >
              <RadioGroupItem value={choice.value} />
              {choice.label}
            </Label>
          ))}
        </RadioGroup>
      </div>
    )
  }
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      {label}
      <Tabs
        value={value}
        onValueChange={(next) => onChange(option.id, String(next))}
      >
        <TabsList aria-labelledby={`${id}-label`}>
          {option.choices.map((choice) => (
            <TabsTrigger
              key={choice.value}
              value={choice.value}
              disabled={!isAvailable}
            >
              {choice.label}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>
    </div>
  )
}

export function PropsView({
  element,
  root,
  lessonId,
  options,
  scenarioLesson,
  onChange,
  onSelect,
  onPreview,
  onClear,
  onShowScenario,
}: {
  element: Element | null
  root: Element | null
  lessonId: LessonId
  options: Options
  scenarioLesson: LessonId
  onChange: (lesson: LessonId, id: string, value: unknown) => void
  onSelect: (element: Element) => void
  onPreview: (element: Element | null) => void
  onClear: () => void
  onShowScenario: (lesson: LessonId) => void
}) {
  const part = element
    ? getAnatomyPart(element.getAttribute("data-slot"))
    : undefined
  const lesson = getLesson(lessonId)
  const path = element && root ? getAnatomyPath(element, root) : []

  return (
    <div className="flex flex-col gap-5 p-4">
      {part ? (
        <section
          aria-labelledby="inspector-part"
          className="flex flex-col gap-2"
        >
          {path.length > 1 ? (
            <nav aria-label="Where it sits">
              <ol className="flex flex-wrap items-center gap-0.5 text-[12px] text-muted-foreground">
                {path.slice(0, -1).map((ancestor, index) => (
                  <li key={index} className="flex items-center gap-0.5">
                    <button
                      type="button"
                      onClick={() => onSelect(ancestor)}
                      onPointerEnter={() => onPreview(ancestor)}
                      onPointerLeave={() => onPreview(null)}
                      className="rounded px-1 font-mono outline-none hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-focus-ring"
                    >
                      {ANATOMY[ancestor.getAttribute("data-slot")!]?.name}
                    </button>
                    <ChevronRightIcon
                      aria-hidden
                      className="size-3 rtl:rotate-180"
                    />
                  </li>
                ))}
              </ol>
            </nav>
          ) : null}
          <div className="flex items-start gap-2">
            <h2
              id="inspector-part"
              tabIndex={-1}
              className="min-w-0 flex-1 font-mono text-[17px] font-semibold break-words outline-none"
            >
              {part.name}
            </h2>
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label="Clear selection"
              onClick={onClear}
            >
              <XIcon />
            </Button>
          </div>
          <p className="text-[13px] leading-relaxed text-muted-foreground">
            {part.role}
          </p>
          <Link
            href={part.href}
            className="flex w-fit items-center gap-1 rounded-md text-[13px] font-medium outline-none hover:underline focus-visible:ring-2 focus-visible:ring-focus-ring"
          >
            Docs
            <ArrowUpRightIcon aria-hidden className="size-3.5" />
          </Link>
        </section>
      ) : (
        <p className="text-[13px] leading-relaxed text-muted-foreground">
          Select a part, in the app or under Structure, for its props. Until
          then, these are for what this chat shows.
        </p>
      )}
      <section
        aria-labelledby="inspector-lesson"
        className="flex flex-col gap-3 border-t border-border pt-4"
      >
        <div className="flex flex-col gap-1">
          <p className="text-[12px] font-medium text-muted-foreground">
            {lesson.name}
          </p>
          <h3
            id="inspector-lesson"
            className="text-[15px] font-semibold text-balance"
          >
            {lesson.title}
          </h3>
          <p className="text-[13px] leading-relaxed text-pretty text-muted-foreground">
            {lesson.lead}
          </p>
        </div>
        {lesson.options.length > 0 ? (
          <div className="flex flex-col gap-3 rounded-xl bg-muted/60 p-3">
            {lesson.options.map((option) => (
              <OptionControl
                key={option.id}
                lessonId={lesson.id}
                option={option}
                options={options}
                onChange={(id, value) => onChange(lesson.id, id, value)}
              />
            ))}
          </div>
        ) : null}
        {lesson.id !== scenarioLesson &&
        lesson.id !== "shell" &&
        lesson.id !== "thread" &&
        lesson.id !== "composer" ? (
          <Button
            variant="secondary"
            size="sm"
            className="self-start"
            onClick={() => onShowScenario(lesson.id)}
          >
            Play the chat that shows it
          </Button>
        ) : null}
        <ul className="flex flex-col gap-1.5">
          {lesson.parts.map((entry) => (
            <li key={entry.name} className="text-[13px]">
              <Link
                href={entry.href}
                className="font-medium outline-none hover:underline focus-visible:ring-2 focus-visible:ring-focus-ring"
              >
                {entry.name}
              </Link>
              <span className="text-muted-foreground"> · {entry.role}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}

// ── Code ────────────────────────────────────────────────────────────────────

/** The lesson's code, with the lines the last option change touched marked. */
export function CodeView({
  lessonId,
  files,
}: {
  lessonId: LessonId
  files: readonly LessonFile[]
}) {
  const [active, setActive] = React.useState(0)
  const file = files[Math.min(active, files.length - 1)]
  const previous = React.useRef(new Map<string, string>())
  const [changed, setChanged] = React.useState<[number, number][]>([])
  const lesson = getLesson(lessonId)

  React.useEffect(() => {
    const before = previous.current.get(file.filename)
    setChanged(getChangedLines(before, file.code))
    previous.current.set(file.filename, file.code)
  }, [file.filename, file.code])

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3 p-4">
      <p className="text-[13px] leading-relaxed text-muted-foreground">
        <span className="font-medium text-foreground">{lesson.name}.</span>{" "}
        Change its props and the lines they touch light up.
      </p>
      {files.length > 1 ? (
        <Tabs
          value={String(active)}
          onValueChange={(value) => setActive(Number(value))}
        >
          <TabsList aria-label="Files">
            {files.map((entry, index) => (
              <TabsTrigger key={entry.filename} value={String(index)}>
                {entry.filename.split("/").at(-1)}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
      ) : null}
      <SyntaxHighlight
        code={file.code}
        filename={file.filename}
        className="min-h-0 flex-1"
      >
        <SyntaxHighlightHeader>
          <SyntaxHighlightIcon />
          <SyntaxHighlightTitle />
          <SyntaxHighlightCopy />
        </SyntaxHighlightHeader>
        <SyntaxHighlightContent
          showLineNumbers
          wrap
          highlightLines={changed}
          className="min-h-0 flex-1 overflow-auto"
        />
      </SyntaxHighlight>
    </div>
  )
}
