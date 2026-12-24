import { setupMetadata, SetupPage } from "./_components/setup-page"

export const metadata = setupMetadata

// /create with none of the wizard's keys, prerendered at build time. A link
// that has some goes to /create/link (lib/create-link-rewrites.mjs).
export const dynamic = "force-static"

export default function CreatePage() {
  return <SetupPage search="" />
}
