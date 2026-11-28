"use client"

import * as React from "react"

import { cn } from "@/lib/utils"

const WIDE_QUERY = "(min-width: 1024px)"

function subscribeToWidth(onChange: () => void) {
  const query = window.matchMedia(WIDE_QUERY)
  query.addEventListener("change", onChange)
  return () => query.removeEventListener("change", onChange)
}

// False on the server, so the first paint lays out the wide stage; narrow
// screens move each visual under its chapter once hydrated. Each visual
// mounts once either way.
function useIsNarrow() {
  return React.useSyncExternalStore(
    subscribeToWidth,
    () => !window.matchMedia(WIDE_QUERY).matches,
    () => false
  )
}

export type StoryChapter = {
  id: string
  label: string
  title: string
  body: string
  visual: React.ReactNode
}

// Chapters scroll on the left; on wide screens the stage on the right sticks
// and shows the chapter that crosses the middle of the viewport. Narrow
// screens show each visual under its chapter.
export function Story({ chapters }: { chapters: StoryChapter[] }) {
  const [activeId, setActiveId] = React.useState(chapters[0].id)
  const chapterRefs = React.useRef(new Map<string, HTMLElement>())
  const isNarrow = useIsNarrow()

  React.useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        const crossing = entries.find((entry) => entry.isIntersecting)
        if (crossing) setActiveId(crossing.target.id)
      },
      { rootMargin: "-45% 0px -45% 0px" }
    )
    for (const element of chapterRefs.current.values()) {
      observer.observe(element)
    }
    return () => observer.disconnect()
  }, [])

  return (
    <div className="grid gap-12 lg:grid-cols-12 lg:gap-16">
      <ol className="flex min-w-0 flex-col lg:col-span-5">
        {chapters.map((chapter, index) => (
          <li
            key={chapter.id}
            id={chapter.id}
            ref={(element) => {
              if (element) chapterRefs.current.set(chapter.id, element)
              else chapterRefs.current.delete(chapter.id)
            }}
            className="flex min-w-0 scroll-mt-24 flex-col gap-6 py-10 lg:min-h-[70vh] lg:justify-center lg:py-0"
          >
            <div className="flex flex-col gap-3">
              <p
                className={cn(
                  "text-[13px] font-medium text-muted-foreground tabular-nums transition-colors duration-move ease-move",
                  activeId === chapter.id && "lg:text-primary-text"
                )}
              >
                {String(index + 1).padStart(2, "0")} · {chapter.label}
              </p>
              <h3 className="text-[28px] leading-[1.15] font-semibold tracking-[-0.015em] text-balance">
                {chapter.title}
              </h3>
              <p className="text-[15px] leading-relaxed text-pretty text-muted-foreground">
                {chapter.body}
              </p>
            </div>
            {isNarrow ? <div className="min-w-0">{chapter.visual}</div> : null}
          </li>
        ))}
      </ol>
      {isNarrow ? null : (
        <div className="hidden lg:col-span-7 lg:block">
          <div className="sticky top-[calc(50vh-15rem)] grid">
            {chapters.map((chapter) => (
              <div
                key={chapter.id}
                aria-hidden={activeId !== chapter.id}
                inert={activeId !== chapter.id}
                className={cn(
                  "col-start-1 row-start-1 transition-[opacity,translate] duration-move ease-move",
                  activeId === chapter.id
                    ? "translate-y-0 opacity-100"
                    : "pointer-events-none translate-y-3 opacity-0"
                )}
              >
                {chapter.visual}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
