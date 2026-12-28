import { Avatar, AvatarFallback } from "@/styles/base-fabricator/ui/avatar"
import { Device } from "@/styles/base-fabricator/ui/device"

const THREADS = [
  { name: "Maya Chen", preview: "The launch deck is ready", time: "9:38" },
  { name: "Leo Martins", preview: "Shipped the onboarding flow", time: "9:12" },
  { name: "Ana Silva", preview: "Can we move standup to 10?", time: "8:47" },
  { name: "Noah Kim", preview: "Invoice #1042 is paid", time: "Mon" },
  { name: "Iris Park", preview: "Notes from the design review", time: "Mon" },
  { name: "Theo Grant", preview: "Lunch on Friday?", time: "Sun" },
]

function getInitials(name: string) {
  return name
    .split(" ")
    .map((part) => part[0])
    .join("")
}

// Live components on the screen. Sizes in cqw (shares of the device's width)
// keep the screen in a phone's proportions at any size, and the insets keep
// it clear of the status bar and the home indicator.
function Inbox() {
  return (
    <div className="flex h-full flex-col gap-[4cqw] px-[5cqw] pt-(--device-inset-top) pb-(--device-inset-bottom)">
      <p className="pt-[2cqw] text-[8cqw] leading-none font-semibold">Inbox</p>
      <ul className="flex flex-col gap-[4.5cqw]">
        {THREADS.map((thread) => (
          <li key={thread.name} className="flex items-center gap-[3cqw]">
            <Avatar className="size-[11cqw]">
              <AvatarFallback className="text-[3.6cqw] text-foreground">
                {getInitials(thread.name)}
              </AvatarFallback>
            </Avatar>
            <div className="flex min-w-0 flex-1 flex-col gap-[0.5cqw]">
              <span className="truncate text-[4.2cqw] leading-tight font-medium">
                {thread.name}
              </span>
              <span className="truncate text-[3.7cqw] leading-tight text-muted-foreground">
                {thread.preview}
              </span>
            </div>
            <span className="self-start text-[3.4cqw] text-muted-foreground tabular-nums">
              {thread.time}
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}

export function DevicePhones() {
  return (
    <div className="grid w-full max-w-xl grid-cols-2 gap-(--density-gap-24) sm:gap-(--density-gap-40)">
      <Device variant="iphone">
        <Inbox />
      </Device>
      <Device variant="android" time="12:30">
        <Inbox />
      </Device>
    </div>
  )
}
