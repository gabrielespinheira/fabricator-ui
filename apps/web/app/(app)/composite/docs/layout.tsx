import { DocsLayout } from "@/components/fabricator/docs-layout"

export default function Layout({ children }: { children: React.ReactNode }) {
  return <DocsLayout scope="composite">{children}</DocsLayout>
}
