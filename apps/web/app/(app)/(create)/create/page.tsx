import type { Metadata } from "next"
import { connection } from "next/server"

import { SetupWizard } from "./_components/setup-wizard"

const title = "Get started"
const description =
  "Make Fabricator UI yours, pick your framework and extras, and get the command that installs it."

export const metadata: Metadata = {
  title,
  description,
  openGraph: {
    images: [
      {
        url: `/og?title=${encodeURIComponent(
          title
        )}&description=${encodeURIComponent(description)}`,
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    images: [
      {
        url: `/og?title=${encodeURIComponent(
          title
        )}&description=${encodeURIComponent(description)}`,
      },
    ],
  },
}

export default async function CreatePage() {
  // The wizard reads its state from the URL. Rendering at request time puts
  // the step in the HTML; prerendered, it would draw only after hydration
  // and push the footer down as it appears.
  // No Suspense boundary: at request time the URL never suspends, and a
  // boundary would let the footer paint first and the step stream in above it.
  await connection()
  return (
    <SetupWizard
      enableTauriMobile={
        process.env.NODE_ENV === "development" ||
        process.env.FABRICATOR_TAURI_MOBILE_SETUP === "1"
      }
    />
  )
}
