"use client"

import * as React from "react"

import {
  DemoPlaceholder,
  GalleryDemo,
  type GalleryItem,
} from "@/app/(app)/(root)/_components/gallery"

import { SHOWCASES } from "../_showcases"

/**
 * A component's demo on the gallery: its showcase when it has one, otherwise
 * the homepage gallery's demo.
 */
export function ComponentDemo({
  item,
  isEager = false,
}: {
  item: GalleryItem
  /** Loads at once, as in the dialog, instead of as it nears the viewport. */
  isEager?: boolean
}) {
  const Showcase = SHOWCASES[item.slug]
  if (!Showcase) return <GalleryDemo item={item} />
  return <LazyShowcase Showcase={Showcase} isEager={isEager} />
}

/** Mounts a showcase once it nears the viewport, so its code loads then. */
function LazyShowcase({
  Showcase,
  isEager,
}: {
  Showcase: React.LazyExoticComponent<React.ComponentType>
  isEager: boolean
}) {
  const ref = React.useRef<HTMLDivElement>(null)
  const [isNear, setIsNear] = React.useState(isEager)

  React.useEffect(() => {
    const element = ref.current
    if (!element || isEager) return
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return
        setIsNear(true)
        observer.disconnect()
      },
      { rootMargin: "800px 0px" }
    )
    observer.observe(element)
    return () => observer.disconnect()
  }, [isEager])

  const placeholder = <DemoPlaceholder />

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
