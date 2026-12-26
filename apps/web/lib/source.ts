import { docs } from "@/.source/server"
import { createGetUrl, loader } from "fumadocs-core/source"

import { compositeRoot } from "./composite"

const docsUrl = createGetUrl("/docs")
const compositeUrl = createGetUrl(compositeRoot)

// The catalog and Markdown renderer share source slugs across both sites.
export const source = loader({
  baseUrl: "/docs",
  url: (slugs) =>
    slugs[0] === "composite" ? compositeUrl(slugs.slice(1)) : docsUrl(slugs),
  source: docs.toFumadocsSource(),
})
