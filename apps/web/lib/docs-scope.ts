import { compositeRoot } from "./composite"

export type DocsScope = "docs" | "composite"

export function getDocsScope(url: string): DocsScope {
  return url === compositeRoot || url.startsWith(compositeRoot + "/")
    ? "composite"
    : "docs"
}
