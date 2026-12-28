import { resolveMenuClasses } from "@fabricator-ui/setup/menu"
import { SyntaxKind } from "ts-morph"

// Adapted from shadcn/ui (MIT). See LICENSE.md and NOTICE.md.
import type { Transformer } from "./types"

export const transformMenu: Transformer = async ({ sourceFile, config }) => {
  for (const attr of sourceFile.getDescendantsOfKind(SyntaxKind.JsxAttribute)) {
    const attrName = attr.getNameNode().getText()
    if (attrName !== "className") {
      continue
    }

    const initializer = attr.getInitializer()
    if (!initializer) {
      continue
    }

    const text = initializer.getText()
    const transformed = resolveMenuClasses(text, config.menuColor)
    if (text !== transformed) attr.setInitializer(transformed)
  }
  return sourceFile
}
