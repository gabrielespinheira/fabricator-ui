// The labels' colours as written classes. The build compiles the classes a
// native file writes, and the sample data is shared with the website, so its
// dots are spelled out here; the test holds them to it.
import type { MailLabelId } from "@/registry/bases/__base__/blocks/mail-01/lib/mail-model"

export const MAIL_LABEL_DOTS: Record<MailLabelId, string> = {
  work: "bg-chart-series-1",
  travel: "bg-chart-series-3",
  receipts: "bg-chart-series-4",
  personal: "bg-chart-series-5",
}
