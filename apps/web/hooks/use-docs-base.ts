"use client"

import { parseAsStringLiteral, useQueryState } from "nuqs"

import { BASE_PARAM, DOCS_BASES } from "@/lib/component-page"

// Base UI is the default and leaves the URL bare.
const baseParser = parseAsStringLiteral(DOCS_BASES)
  .withDefault("base")
  .withOptions({ history: "replace", scroll: false, clearOnDefault: true })

/** The base a docs page's previews render on, from ?base=. */
export function useDocsBase() {
  return useQueryState(BASE_PARAM, baseParser)
}
