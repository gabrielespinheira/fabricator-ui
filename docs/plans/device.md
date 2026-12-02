# Device

A wrapper that shows anything (a screenshot, a video, an iframe, live components) on a device, for websites and showcases. Inspired by the homepage's browser window around the blocks.

## Decisions

- **Item `device`, export `Device`**, `variant` = `safari | chrome | windows | iphone | ipad | android` (default `safari`). Props: `url` (browsers), `title` (Chrome tab, Windows title bar), `time` (status bar clock, `9:41`), `showStatusBar` (off for phone screenshots). Group: Content.
- **One HTML source** (`registry/fabricator/shared/ui/device.tsx`) compiled for every base; no primitive.
- **Hardware from a model.** `shared/lib/device-model.ts` holds the iPhone 17 Pro, iPad Pro 11 (M4, landscape) and Pixel 10 Pro measured as shares of the body's width: aspect, corner, bezel, camera, status bar, home indicator, insets, side buttons. The web writes them as `cqw` CSS variables on the root; React Native multiplies them by the measured width. One source, same proportions on both platforms.
- **Window chrome scales like a picture.** `--device-px` = `clamp(0.75px, 100cqw / 1280, 1px)`: real size from 1280px wide, in step below, floored where text stays legible beside live content. Without it, a screenshot shrunk into a docs column got a full-size toolbar. `getWindowScale` is the same clamp for React Native.
- **Tabs.** `tabs` (value, title, url, icon) on Safari and Chrome with one `DevicePanel` per tab; `value`, `defaultValue`, `onValueChange`. A plain-HTML tab list on WAI-ARIA's tabs pattern, so every base shares one source; the key logic is `getTabTargetIndex` in the model. The open tab's `url` fills the address.
- **OS corners.** Windows keep the system's corner scaled with the chrome (macOS 10px, Windows 11 8px) in every look shape, allowed in `radius-usage.test.ts`.
- **Insets.** `--device-inset-top` / `--device-inset-bottom` on the web, `useDeviceInsets()` on React Native, so live content clears the status bar and home indicator. The status bar draws in the text colour; `dark` on a Device whitens it over a dark picture (web only).
- **The chrome is a picture**: `aria-hidden`, nothing pressable. Real colours for hardware and traffic lights are recorded in COMPONENTS.md's known deviations.

## Follow-ups

- iPad portrait and phone landscape (`orientation`), if asked for.
- A Windows desktop (taskbar) variant, if "Windows" should mean the whole desktop rather than a window.
- Phone screenshots of the blocks (`public/blocks/*-phone-*.webp`) for richer phone demos.
- Native: Chrome's concave tab feet, camera glints, a scoped dark status bar.
