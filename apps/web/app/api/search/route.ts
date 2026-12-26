import { createFromSource } from "fumadocs-core/search/server"

import { getDocsScope } from "@/lib/docs-scope"
import { source } from "@/lib/source"

export const { GET } = createFromSource(source, {
  buildIndex: ({ url, data }) => ({
    id: url,
    url,
    title: data.title,
    description: data.description,
    structuredData: data.structuredData,
    tag: getDocsScope(url),
  }),
})
