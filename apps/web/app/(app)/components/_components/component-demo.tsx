"use client"

import * as React from "react"

import { Skeleton } from "@/styles/base-fabricator/ui/skeleton"
import {
  GalleryDemo,
  type GalleryItem,
} from "@/app/(app)/(root)/_components/gallery"

import { SHOWCASES } from "../_showcases"

/**
 * A component's demo on the gallery: its showcase when it has one, otherwise
 * the homepage gallery's demo.
 */
export function ComponentDemo({ item }: { item: GalleryItem }) {
  const Showcase = SHOWCASES[item.slug]
  if (!Showcase) return <GalleryDemo item={item} />
  return <LazyShowcase Showcase={Showcase} />
}

/** Mounts a showcase once it nears the viewport, so its code loads then. */
function LazyShowcase({
  Showcase,
}: {
  Showcase: React.LazyExoticComponent<React.ComponentType>
}) {
  const ref = React.useRef<HTMLDivElement>(null)
  const [isNear, setIsNear] = React.useState(false)

  React.useEffect(() => {
    const element = ref.current
    if (!element) return
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return
        setIsNear(true)
        observer.disconnect()
      },
      { rootMargin: "400px 0px" }
    )
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  const placeholder = (
    <Skeleton aria-hidden className="h-24 w-full max-w-64 rounded-xl" />
  )

  return (
    <div
      ref={ref}
      className="flex w-full max-w-full min-w-0 items-center justify-center"
    >
      {isNear ? (
        <ShowcaseBoundary fallback={placeholder}>
          <React.Suspense fallback={placeholder}>
            <Showcase />
          </React.Suspense>
        </ShowcaseBoundary>
      ) : (
        placeholder
      )}
    </div>
  )
}

/** Keeps one failing showcase from taking the gallery down. */
class ShowcaseBoundary extends React.Component<
  { fallback: React.ReactNode; children: React.ReactNode },
  { hasFailed: boolean }
> {
  state = { hasFailed: false }

  static getDerivedStateFromError() {
    return { hasFailed: true }
  }

  render() {
    return this.state.hasFailed ? this.props.fallback : this.props.children
  }
}
