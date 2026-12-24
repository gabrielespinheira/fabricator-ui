import { setupMetadata, SetupPage } from "../_components/setup-page"

export const metadata = setupMetadata

type SearchParams = Record<string, string | string[] | undefined>

// /create with any of the wizard's keys, served by the rewrites in
// lib/create-link-rewrites.mjs. It renders at request time, so the link's step
// and choices are in the HTML.
export default async function CreateLinkPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>
}) {
  const search = new URLSearchParams()
  for (const [key, value] of Object.entries(await searchParams)) {
    for (const item of [value ?? []].flat()) search.append(key, item)
  }
  return <SetupPage search={search.toString()} />
}
