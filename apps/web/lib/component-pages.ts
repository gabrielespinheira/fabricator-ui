import { isReactNativeOnlyPage } from "@/lib/component-page"
import { source } from "@/lib/source"

const COMPONENT_DOCS_PATH = "/docs/components/"

/** Component pages with a React half: every page but the React Native only ones. */
export async function getReactComponentPages() {
  const pages = source
    .getPages()
    .filter((page) => page.url.startsWith(COMPONENT_DOCS_PATH))
  const raws = await Promise.all(pages.map((page) => page.data.getText("raw")))
  return pages.filter((_, index) => !isReactNativeOnlyPage(raws[index]))
}
