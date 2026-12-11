import { nativeDocs } from "@/.source/server"

// The React Native halves of component pages, by component name.
const nativeDocsByName = new Map(
  nativeDocs.map((doc) => [doc.info.path.replace(/\.mdx$/, ""), doc])
)

export function getNativeDoc(name: string) {
  return nativeDocsByName.get(name)
}
