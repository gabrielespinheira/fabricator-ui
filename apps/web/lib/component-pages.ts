import { isComponentPage } from "@/lib/component-groups"
import { source } from "@/lib/source"

/** Every component page, one per component at /docs/components/<name>. */
export function getComponentPages() {
  return source.getPages().filter((page) => isComponentPage(page.url))
}
