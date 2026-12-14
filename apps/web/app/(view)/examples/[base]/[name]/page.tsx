import { type Metadata } from "next"
import { notFound } from "next/navigation"
import { getComponent } from "@/examples/__components__"
import { ExamplesIndex } from "@/examples/__index__"

import { siteConfig } from "@/lib/config"
import { absoluteUrl } from "@/lib/utils"

import { InvalidStageWidthError, parseStage } from "./stage"
import { StageThemeKey } from "./stage-theme-key"

export const dynamicParams = true
export const revalidate = 3600

function getExample(base: string, name: string) {
  const item = ExamplesIndex[base]?.[name]
  const Component = getComponent(base, name)
  if (!item || !Component) {
    return null
  }
  return { item, Component }
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ base: string; name: string }>
}): Promise<Metadata> {
  const { base, name } = await params
  const example = getExample(base, name)

  if (!example) {
    return {}
  }

  const title = example.item.name

  return {
    title,
    openGraph: {
      title,
      type: "article",
      url: absoluteUrl(`/examples/${base}/${title}`),
      images: [
        {
          url: siteConfig.ogImage,
          width: 1200,
          height: 630,
          alt: siteConfig.name,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title,
      images: [siteConfig.ogImage],
    },
  }
}

function readStage(value: string | string[] | undefined) {
  try {
    return parseStage(value)
  } catch (error) {
    if (error instanceof InvalidStageWidthError) return notFound()
    throw error
  }
}

export default async function ExamplePage({
  params,
  searchParams,
}: {
  params: Promise<{ base: string; name: string }>
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>
}) {
  const { base, name } = await params
  const example = getExample(base, name)

  if (!example) {
    return notFound()
  }

  const { Component } = example
  const stage = readStage((await searchParams).stage)

  if (!stage) {
    return <Component />
  }

  return (
    <main className="flex min-h-svh items-center justify-center bg-background p-8 text-foreground">
      <StageThemeKey />
      <div className="max-w-full" style={{ width: stage.width }}>
        <Component />
      </div>
    </main>
  )
}
