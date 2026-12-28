import { Device } from "@/styles/base-fabricator/ui/device"

// Over a dark picture, `dark` on the Device draws the status bar in white,
// as iOS does. A screenshot taken on a phone has its own status bar: turn
// the drawn one off. The camera and the home indicator stay, as on the
// device.
export function DeviceStatusBar() {
  return (
    <div className="grid w-full max-w-xl grid-cols-2 gap-(--density-gap-24) sm:gap-(--density-gap-40)">
      <Device variant="iphone" time="10:24" className="dark">
        <img
          src="/media/sintel-trailer-cover.jpg"
          alt="Sintel's cover"
          className="size-full object-cover"
        />
      </Device>
      <Device variant="iphone" showStatusBar={false}>
        <img
          src="/media/sintel-trailer-cover.jpg"
          alt="Sintel's cover"
          className="size-full object-cover"
        />
      </Device>
    </div>
  )
}
