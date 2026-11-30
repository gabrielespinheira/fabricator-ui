import { Kbd, KbdGroup } from "@/styles/base-fabricator/ui/kbd"

const SHORTCUTS = [
  { action: "Search", keys: ["⌘", "K"] },
  { action: "New issue", keys: ["C"] },
  { action: "Command palette", keys: ["⇧", "⌘", "P"] },
  { action: "Toggle sidebar", keys: ["⌘", "B"] },
]

export function KbdShowcase() {
  return (
    <ul className="flex w-full max-w-60 flex-col gap-3 text-sm">
      {SHORTCUTS.map(({ action, keys }) => (
        <li key={action} className="flex items-center justify-between gap-4">
          <span className="text-muted-foreground">{action}</span>
          <KbdGroup>
            {keys.map((key) => (
              <Kbd key={key}>{key}</Kbd>
            ))}
          </KbdGroup>
        </li>
      ))}
    </ul>
  )
}
