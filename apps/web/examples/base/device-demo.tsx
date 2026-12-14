import { Avatar, AvatarFallback } from "@/styles/base-fabricator/ui/avatar"
import { Device } from "@/styles/base-fabricator/ui/device"

const PAYMENTS = [
  { name: "Cloudflare", initials: "CF", amount: "−$412.20", time: "9:38" },
  { name: "Figma", initials: "FI", amount: "−$75.00", time: "9:12" },
  { name: "Stripe payout", initials: "ST", amount: "+$8,240.00", time: "8:47" },
  { name: "Linear", initials: "LI", amount: "−$96.00", time: "Mon" },
  { name: "Vercel", initials: "VE", amount: "−$20.00", time: "Mon" },
  { name: "Notion", initials: "NO", amount: "−$48.00", time: "Sun" },
  {
    name: "Client invoice #1042",
    initials: "AC",
    amount: "+$4,800.00",
    time: "Sat",
  },
  { name: "GitHub", initials: "GH", amount: "−$84.00", time: "Fri" },
]

// A dashboard in Safari and the same product on a phone in front of it, the
// way a landing page shows one product on every screen. The window holds a
// screenshot; the phone draws live components, sized in cqw so they keep a
// phone's proportions.
export function DeviceDemo() {
  return (
    <div className="relative w-full max-w-3xl pe-[12%] pb-[8%]">
      <Device variant="safari" url="acme.com/dashboard">
        <img
          width={2560}
          height={1440}
          loading="lazy"
          decoding="async"
          src="/blocks/finance-01-light.webp"
          alt="The Acme finance dashboard"
          className="block w-full dark:hidden"
        />
        <img
          width={2560}
          height={1440}
          loading="lazy"
          decoding="async"
          src="/blocks/finance-01-dark.webp"
          alt="The Acme finance dashboard"
          className="hidden w-full dark:block"
        />
      </Device>
      <Device variant="iphone" className="absolute end-0 bottom-0 w-[30%]">
        <div className="flex h-full flex-col gap-[4cqw] px-[5cqw] pt-(--device-inset-top) pb-(--device-inset-bottom)">
          <div className="flex flex-col gap-[1cqw] pt-[2cqw]">
            <span className="text-[3.7cqw] text-muted-foreground">
              Cash balance
            </span>
            <span className="text-[9cqw] leading-none font-semibold tabular-nums">
              $1,284,310
            </span>
          </div>
          <ul className="flex flex-col gap-[4.5cqw] pt-[2cqw]">
            {PAYMENTS.map((payment) => (
              <li key={payment.name} className="flex items-center gap-[3cqw]">
                <Avatar className="size-[10cqw]">
                  <AvatarFallback className="text-[3.4cqw] text-foreground">
                    {payment.initials}
                  </AvatarFallback>
                </Avatar>
                <div className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate text-[4cqw] leading-tight font-medium">
                    {payment.name}
                  </span>
                  <span className="text-[3.4cqw] leading-tight text-muted-foreground tabular-nums">
                    {payment.time}
                  </span>
                </div>
                <span className="text-[3.8cqw] font-medium tabular-nums">
                  {payment.amount}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </Device>
    </div>
  )
}
