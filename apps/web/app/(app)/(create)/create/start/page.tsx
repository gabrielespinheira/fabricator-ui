import { setupMetadata, SetupPage } from "../_components/setup-page"

export const metadata = setupMetadata

// /create with none of the wizard's keys, prerendered at build time and
// served by the rewrite in lib/create-static-rewrite.mjs.
export const dynamic = "force-static"

export default function CreateStartPage() {
  return <SetupPage search="" />
}
