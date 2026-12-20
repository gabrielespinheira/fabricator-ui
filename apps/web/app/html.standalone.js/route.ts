import { redirectToHtmlScript } from "@/lib/html-script"

export const revalidate = false

export function GET() {
  return redirectToHtmlScript("standalone")
}
