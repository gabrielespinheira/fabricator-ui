import type { Metadata } from "next"
import { NuqsAdapter } from "nuqs/adapters/react"

import { SetupWizard } from "./setup-wizard"

const title = "Get started"
const description =
  "Make Fabricator UI yours, pick your framework and extras, and get the command that installs it."
const image = `/og?title=${encodeURIComponent(title)}&description=${encodeURIComponent(description)}`

export const setupMetadata: Metadata = {
  title,
  description,
  // /create/start is the same page, prerendered (lib/create-static-rewrite.mjs).
  alternates: { canonical: "/create" },
  openGraph: { images: [{ url: image }] },
  twitter: { card: "summary_large_image", images: [{ url: image }] },
}

/**
 * The Get started page for one query string. nuqs reads it from `search` on
 * the server and from the address in the browser, so the HTML already shows
 * the link's step and choices, and nothing calls `useSearchParams`, which
 * would hand a prerendered page to the client to draw.
 */
export function SetupPage({ search }: { search: string }) {
  return (
    <NuqsAdapter serverSearch={search}>
      <SetupWizard
        enableTauriMobile={
          process.env.NODE_ENV === "development" ||
          process.env.FABRICATOR_TAURI_MOBILE_SETUP === "1"
        }
      />
    </NuqsAdapter>
  )
}
