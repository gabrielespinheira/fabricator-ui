import { DemoColumn, DemoFrame } from "@/components/foundations/demo-frame"
import { Scroll } from "@/styles/base-fabricator/ui/scroll-area"

const RELEASES = Array.from({ length: 24 }, (_, index) => `v1.${23 - index}.0`)

function Releases() {
  return (
    <ul className="flex flex-col p-1">
      {RELEASES.map((release) => (
        <li
          key={release}
          className="flex h-8 items-center justify-between rounded-lg px-2 text-[13px]"
        >
          <span className="text-foreground">{release}</span>
          <span className="text-[12px] text-muted-foreground">Maintenance</span>
        </li>
      ))}
    </ul>
  )
}

const BOX = "h-56 rounded-xl bg-surface-3 shadow-surface-3"

/** Native, overlay and hidden scrollbars side by side. */
export function ScrollbarsDemo() {
  return (
    <DemoFrame
      className="items-start gap-4 sm:px-6"
      caption="With a mouse or trackpad, hover each list and scroll. The third list uses a fade with the bar turned off."
    >
      <DemoColumn
        className="w-40"
        label="Native"
        note="Any overflow container, no markup"
      >
        <div className={`${BOX} overflow-y-auto`} tabIndex={0}>
          <Releases />
        </div>
      </DemoColumn>
      <DemoColumn
        className="w-40"
        label="Overlay"
        note="Thin thumb that widens on hover"
      >
        <Scroll className={BOX}>
          <Releases />
        </Scroll>
      </DemoColumn>
      <DemoColumn
        className="w-40"
        label="Hidden"
        note="Fades show where more items wait"
      >
        <Scroll className={BOX} fade scrollbar={false}>
          <Releases />
        </Scroll>
      </DemoColumn>
    </DemoFrame>
  )
}
