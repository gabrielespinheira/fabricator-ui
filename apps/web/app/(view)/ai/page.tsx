import { type Metadata } from "next"

import { AiApp } from "./_components/ai-app"

const title = "AI chat, part by part"
const description =
  "A whole AI app built from Fabricator UI that explains itself: point at any part to see its name, then change its props and read its code."

const ogImage = `/og?title=${encodeURIComponent(title)}&description=${encodeURIComponent(description)}`

export const dynamic = "force-static"
export const revalidate = false

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/ai" },
  openGraph: { images: [{ url: ogImage }] },
  twitter: { card: "summary_large_image", images: [{ url: ogImage }] },
}

export default function AiPage() {
  return <AiApp />
}
