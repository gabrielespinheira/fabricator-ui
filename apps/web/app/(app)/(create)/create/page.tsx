import { setupMetadata, SetupPage } from "./_components/setup-page"

export const metadata = setupMetadata

type SearchParams = Record<string, string | string[] | undefined>

// A link's choices render at request time, so its step is in the HTML. The
// plain /create, with none of them, is served prerendered from /create/start
// (lib/create-static-rewrite.mjs).
export default async function CreatePage({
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
