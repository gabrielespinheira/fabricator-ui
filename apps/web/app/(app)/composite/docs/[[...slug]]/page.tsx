import { createDocsRoute } from "@/components/fabricator/docs-page"

export const revalidate = false
export const dynamic = "force-static"
export const dynamicParams = false

const route = createDocsRoute("composite")
export const generateStaticParams = route.generateStaticParams
export const generateMetadata = route.generateMetadata
export default route.Page
