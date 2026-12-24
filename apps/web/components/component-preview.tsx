import * as React from "react"
import Image from "next/image"
import { cn } from "cn"

import { getRegistryComponent } from "@/lib/registry"
import { SITE_STYLE_NAME } from "@/lib/site-style"
import { ComponentPreviewTabs } from "@/components/component-preview-tabs"
import { ComponentSource } from "@/components/component-source"
import { DocsPlayground } from "@/components/docs-playground"
import { FramePreview } from "@/components/fabricator/frame-preview"
import { PLAYGROUND_SLUGS } from "@/app/(app)/components/_lib/playground-slugs"

export function ComponentPreview({
  name,
  type,
  className,
  previewClassName,
  align = "center",
  hideCode = false,
  chromeLessOnMobile = false,
  caption,
  wide = false,
  fit = false,
  ...props
}: React.ComponentProps<"div"> & {
  name: string
  align?: "center" | "start" | "end"
  description?: string
  hideCode?: boolean
  type?: "block" | "component" | "example" | "frame"
  chromeLessOnMobile?: boolean
  previewClassName?: string
  /** Breaks out of the prose into the docs column, for big components. */
  wide?: boolean
  /** A frame as tall as its demo, unscaled; a number is the height it opens at (type="frame"). */
  fit?: boolean | number
  caption?: string
}) {
  if (type === "block") {
    const content = (
      <div
        data-not-typeset
        className="relative mt-6 aspect-[4/2.5] w-full overflow-hidden rounded-2xl border md:-mx-1"
      >
        <Image
          src={`/images/blocks/${name}-light.webp`}
          alt={name}
          width={1440}
          height={900}
          className="absolute top-0 left-0 z-20 h-full w-[1600px] max-w-none bg-background object-cover object-left-top md:hidden dark:hidden md:dark:hidden"
        />
        <Image
          src={`/images/blocks/${name}-dark.webp`}
          alt={name}
          width={1440}
          height={900}
          className="absolute top-0 left-0 z-20 hidden h-full w-[1600px] max-w-none bg-background object-cover object-left-top md:hidden dark:block md:dark:hidden"
        />
        <div className="absolute inset-0 hidden w-[1600px] bg-background md:block">
          <iframe
            src={`/view/${SITE_STYLE_NAME}/${name}`}
            title={name}
            className="size-full"
          />
        </div>
      </div>
    )

    if (caption) {
      return (
        <figure className="flex flex-col gap-4">
          {content}
          <figcaption className="text-center text-sm text-muted-foreground">
            {caption}
          </figcaption>
        </figure>
      )
    }

    return content
  }

  // Fabricator: a full-page demo (app shells like Sidebar) in an iframe laid
  // out at desktop width, with the usual Preview / Code tabs.
  if (type === "frame") {
    return (
      <ComponentPreviewTabs
        data-frame=""
        data-wide={wide ? "" : undefined}
        className={className}
        previewClassName={cn(
          fit ? "h-auto" : "h-[36rem] p-0",
          previewClassName
        )}
        hideCode={hideCode}
        component={
          <FramePreview
            src={`/view/${SITE_STYLE_NAME}/${name}`}
            title={name}
            fit={fit}
          />
        }
        source={<ComponentSource name={name} collapsible={false} />}
        {...props}
      />
    )
  }

  const Component = getRegistryComponent(name, SITE_STYLE_NAME)

  if (!Component) {
    return (
      <p className="mt-6 text-sm text-muted-foreground">
        Component{" "}
        <code className="relative rounded bg-muted px-[0.3rem] py-[0.2rem] font-mono text-sm">
          {name}
        </code>{" "}
        not found in registry.
      </p>
    )
  }

  const content = (
    <ComponentPreviewTabs
      className={className}
      previewClassName={previewClassName}
      align={align}
      hideCode={hideCode}
      component={React.createElement(Component)}
      source={<ComponentSource name={name} collapsible={false} />}
      sourcePreview={
        <ComponentSource name={name} collapsible={false} maxLines={3} />
      }
      chromeLessOnMobile={chromeLessOnMobile}
      data-wide={wide ? "" : undefined}
      {...props}
    />
  )

  // A page's first example, `<item>-demo`, opens on the item's playground
  // when it has one: the component with its props to change.
  const slug = name.endsWith("-demo") ? name.slice(0, -"-demo".length) : null
  const controlCount = slug ? PLAYGROUND_SLUGS.get(slug) : undefined
  if (slug && !hideCode && !caption && controlCount !== undefined) {
    return (
      <DocsPlayground
        slug={slug}
        controlCount={controlCount}
        fallback={content}
      />
    )
  }

  if (caption) {
    return (
      <figure
        data-hide-code={hideCode}
        className="flex flex-col data-[hide-code=true]:gap-4"
      >
        {content}
        <figcaption className="-mt-8 text-center text-sm text-muted-foreground data-[hide-code=true]:mt-0">
          {caption}
        </figcaption>
      </figure>
    )
  }

  return content
}
