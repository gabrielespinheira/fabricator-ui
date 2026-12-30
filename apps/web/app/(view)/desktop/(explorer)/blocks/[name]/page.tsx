import { notFound } from "next/navigation"

import { APP_BLOCKS } from "../../../_lib/app-blocks"

export const dynamic = "force-static"
export const dynamicParams = false

export function generateStaticParams() {
  return APP_BLOCKS.map(({ name }) => ({ name }))
}

// The block itself is rendered by the explorer layout.
export default async function DesktopBlockPage({
  params,
}: {
  params: Promise<{ name: string }>
}) {
  const { name } = await params
  if (!APP_BLOCKS.some((block) => block.name === name)) notFound()
  return null
}
