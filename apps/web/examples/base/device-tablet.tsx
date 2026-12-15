import { Device } from "@/styles/base-fabricator/ui/device"

// The iPad is drawn on its side, as it's made to be held. A desktop
// screenshot starts under the status bar, as an app's first row does, and
// fills the rest from its top-left corner.
export function DeviceTablet() {
  return (
    <Device variant="ipad" className="max-w-2xl">
      <div className="size-full pt-(--device-inset-top)">
        <img
          width={2560}
          height={1440}
          loading="lazy"
          decoding="async"
          src="/blocks/members-01-light.webp"
          alt="Acme members on an iPad"
          className="size-full object-cover object-left-top dark:hidden"
        />
        <img
          width={2560}
          height={1440}
          loading="lazy"
          decoding="async"
          src="/blocks/members-01-dark.webp"
          alt="Acme members on an iPad"
          className="hidden size-full object-cover object-left-top dark:block"
        />
      </div>
    </Device>
  )
}
