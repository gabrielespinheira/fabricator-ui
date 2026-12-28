import { type SaasApp } from "@/registry/bases/__base__/blocks/saas-01/lib/saas-model"

export const SAAS_GROUPS: {
  id: string
  label?: string
  apps: { id: SaasApp; label: string }[]
}[] = [
  { id: "start", apps: [{ id: "home", label: "Home" }] },
  {
    id: "work",
    label: "Work",
    apps: [
      { id: "board", label: "Board" },
      { id: "docs", label: "Docs" },
      { id: "files", label: "Files" },
      { id: "assets", label: "Assets" },
      { id: "calendar", label: "Calendar" },
      { id: "rooms", label: "Rooms" },
    ],
  },
  {
    id: "talk",
    label: "Talk",
    apps: [
      { id: "messages", label: "Messages" },
      { id: "mail", label: "Mail" },
      { id: "support", label: "Support" },
    ],
  },
  {
    id: "grow",
    label: "Grow",
    apps: [
      { id: "customers", label: "Customers" },
      { id: "videos", label: "Videos" },
      { id: "automations", label: "Automations" },
      { id: "analytics", label: "Analytics" },
    ],
  },
]

export const APP_LABELS = Object.fromEntries(
  SAAS_GROUPS.flatMap(({ apps }) => apps.map(({ id, label }) => [id, label]))
) as Record<SaasApp, string>

/** The apps whose records take the sidebar while they are open. */
export const SUB_SIDEBAR_APPS = [
  "messages",
  "mail",
  "support",
] as const satisfies SaasApp[]
