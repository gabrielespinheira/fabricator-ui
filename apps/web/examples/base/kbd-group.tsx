import { Kbd, KbdGroup } from "@/styles/base-fabricator/ui/kbd"

export default function KbdGroupExample() {
  return (
    <div className="flex flex-col items-center gap-(--density-gap-16)">
      <p className="type-sm text-muted-foreground">
        Use{" "}
        <KbdGroup>
          <Kbd>Ctrl + B</Kbd>
          <Kbd>Ctrl + K</Kbd>
        </KbdGroup>{" "}
        to open the command palette
      </p>
    </div>
  )
}
