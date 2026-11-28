import { Device } from "@/styles/radix-fabricator/ui/device"

// Anything can go on the screen: here a video that plays on its own, muted,
// as a hero's backdrop does.
export function DeviceVideo() {
  return (
    <Device variant="chrome" url="acme.com/watch" className="max-w-2xl">
      <video
        src="/media/sintel-trailer.mp4"
        poster="/media/sintel-trailer.jpg"
        aria-label="Sintel trailer"
        autoPlay
        muted
        loop
        playsInline
        className="block aspect-video w-full object-cover"
      />
    </Device>
  )
}
