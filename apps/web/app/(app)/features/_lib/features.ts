// The features the /features page presents, in order. Each preview is mapped
// by id in the page.

export type Feature = {
  id: string
  name: string
  title: string
  lead: string
  reasons: string[]
  code: string
  language: "tsx" | "bash"
  docs: { href: string; label: string }
  /** The preview takes the page's full width, under the words. */
  isWide?: boolean
}

export const FEATURES = [
  {
    id: "branding",
    name: "Branding",
    title: "Your brand in one file",
    lead: "The whole look lives in one theme, and no component needs editing. Choose a colour, a surface, the corners, a typeface and the icons, or press Shuffle, and every component follows in light and dark.",
    reasons: [
      "Your colour stays exact: #FFD400 is #FFD400 in light and dark, and its label turns black or white to stay AA.",
      "The surfaces share one base colour, so a tint runs through the page, the sidebar, cards and menus together.",
      "Density and motion can also change for one region, so a compact table and a smooth landing page live in one app.",
    ],
    code: `import { defineTheme } from "@fab-js/theme"

export const theme = defineTheme({
  surface: "slate",
  primary: "#7c3aed",
  radius: "large",
  font: "geist",
  iconStyle: "duotone",
})`,
    language: "tsx",
    docs: { href: "/docs/foundations/theme", label: "Theme" },
  },
  {
    id: "app-shell",
    name: "App Shell",
    title: "A frame for the whole app",
    lead: "App Shell puts an app's frame together: a sidebar, a main column with its header, and a bottom bar on phones, with a right panel and a status bar when the app needs them. It adapts to the room it has, so the same shell works in a browser, on a phone and inside an Electron or Tauri window.",
    reasons: [
      "The sidebar sits inset beside the page and collapses to icons, hides, or stays open, with its state remembered between visits. On a phone, the header's toggle slides it in from the left beside the bottom bar.",
      "The right panel resizes from its edge and holds tabbed views; on a phone it becomes a drawer or swaps in over the page.",
      "The layout follows the shell's own width, not the window's, and F6 moves focus between the sidebar, the page and the panel.",
    ],
    code: `<AppShell storageKey="acme">
  <Sidebar collapsible="icon">…</Sidebar>
  <AppShellMain>…</AppShellMain>
  <AppShellPanel id="inspector" label="Inspector">
    …
  </AppShellPanel>
</AppShell>`,
    language: "tsx",
    docs: { href: "/docs/components/app-shell", label: "App Shell" },
    isWide: true,
  },
  {
    id: "fluid-hover",
    name: "Fluid hover",
    title: "One highlight that follows the hand",
    lead: "Menus, selects, tabs, tables, accordions and the sidebar share one highlight that glides to the item nearest the pointer. It never switches off between rows, so a list reads as one surface instead of a stack of buttons.",
    reasons: [
      "A plain :hover goes dark in every gap, and each blink pulls the eye back to the list.",
      "The nearest item always wins, so a click in the gap between two rows still lands.",
      "It follows keyboard focus while the pointer is away, and skips disabled rows.",
    ],
    code: `const fluid = useFluidHover({
  items: "[data-item]",
})

<div ref={fluid.attach} {...fluid.props}>
  <FluidHoverHighlight hover={fluid.hover} />
  {items}
</div>`,
    language: "tsx",
    docs: { href: "/docs/foundations/fluid-hover", label: "Fluid Hover" },
  },
  {
    id: "squircle",
    name: "Squircle",
    title: "Corners that ease into the edge",
    lead: "Every corner is continuous, the way Apple draws them, at any of four sizes. A circular corner meets the straight edge with a visible kink; a superellipse blends into it, so cards and buttons look softer at the same radius.",
    reasons: [
      "Corners come from roles (control, surface, card), so nested layers stay concentric at every size.",
      "The radius changes corners alone, so switching between Small and Extra large never moves a layout.",
      "Chrome, Edge and Electron draw it with CSS corner-shape, iOS with a continuous border curve. Other browsers fall back to round corners.",
    ],
    code: `npx fabcli@latest create my-app --radius large`,
    language: "bash",
    docs: { href: "/docs/foundations/radius#squircles", label: "Radius" },
  },
  {
    id: "surfaces",
    name: "Surfaces",
    title: "Depth instead of dividing lines",
    lead: "Eight elevation levels, each a background paired with its own shadow. The shadow starts with a 1px ring that draws the edge, so cards, menus and dialogs need no borders. In dark mode each level is a step lighter than the one below.",
    reasons: [
      "Height separates layers, which keeps screens calm and free of lines.",
      "Hover and press are translucent washes (bg-hover, bg-active), so they work on any level.",
      "One base colour tints the whole ladder, with text kept AA in light and dark.",
    ],
    code: `<div className="bg-surface-3 shadow-surface-3">
  {/* a card or a popover */}
</div>`,
    language: "tsx",
    docs: { href: "/docs/foundations/colors#surfaces", label: "Colors" },
  },
  {
    id: "sounds",
    name: "Sounds",
    title: "Interfaces you can hear",
    lead: "Thirty-two short, quiet sounds, synthesized with the Web Audio API at the moment they play. There are no audio files and no dependencies, and your components don't change.",
    reasons: [
      "A light click marks a selection. Every tab uses the same click, and selecting it again stays quiet.",
      "<SoundEffects /> reads data-slot and ARIA roles. Opening a dialog plays one soft swell, with no extra button click.",
      "Pass the person's setting to enabled and they can switch sounds off.",
    ],
    code: `<SoundEffects enabled={soundsOn} />

<Button data-sound="none">Silent button</Button>`,
    language: "tsx",
    docs: { href: "/docs/foundations/sounds", label: "Sounds" },
  },
  {
    id: "scroll-fade",
    name: "Scroll fade",
    title: "Edges that show there's more",
    lead: "A scroller dissolves at the edge where more content waits and sharpens when you reach the end. It is one class, drawn on an eased curve, with no JavaScript and no scroll listeners.",
    reasons: [
      "The mask fades the content itself, so it fits any background without picking a colour.",
      "An inset starts the fade below a sticky header, so the header stays solid while rows dissolve under it.",
      "A list that doesn't overflow gets no fade, so you can add it everywhere.",
    ],
    code: `<div className="scroll-fade overflow-y-auto">
  {rows}
</div>
<div className="scroll-fade-x overflow-x-auto">
  {filters}
</div>`,
    language: "tsx",
    docs: { href: "/docs/foundations/scroll#fading-edges", label: "Scroll" },
  },
  {
    id: "blueprint",
    name: "Blueprint",
    title: "Sketched into place",
    lead: "Wrap any component and it is drawn before it appears: a dot field ripples out, guides and a dotted outline frame it, every box and line of text is traced, then the real content fades in over the drawing.",
    reasons: [
      "It reads the layout from what you wrap, so a card, a form or a whole panel each gets its own drawing.",
      "With loading, the sketch holds and keeps scanning until the data arrives, so it doubles as a loading state.",
      "Its timing follows the motion setting, and Reduce Motion skips the drawing.",
    ],
    code: `<Blueprint loading={isLoading}>
  <Card>…</Card>
</Blueprint>`,
    language: "tsx",
    docs: { href: "/docs/foundations/loader#blueprint", label: "Loader" },
  },
  {
    id: "text-motion",
    name: "Text motion",
    title: "Headlines that play in",
    lead: "Text Motion splits a string into characters, words or lines and plays each piece in after the last. Effects are layers, so fade, blur, rise and the rest combine in any set.",
    reasons: [
      "A group plays a heading and its paragraph as one gesture, and Rotate cycles a word in place without moving the sentence.",
      "Every time comes from the reveal motion role, so the project's speed retimes it, and Reduce Motion shows the text at once.",
      "Screen readers get the whole text at once, and without JavaScript it simply shows.",
    ],
    code: `<h1>
  <TextMotion effect={["fade", "blur", "rise"]}>
    Make the first line land
  </TextMotion>
</h1>`,
    language: "tsx",
    docs: { href: "/docs/components/text-motion", label: "Text Motion" },
  },
  {
    id: "icons",
    name: "Icons",
    title: "Icons drawn for the components",
    lead: "Fabricator Icons is our own library, drawn on a 24 × 24 grid with rounded strokes, and the components use it from the first install. Every UI icon comes in Outline, Fill and Duotone, and each one animates on the web under the same name.",
    reasons: [
      "Set iconStyle in the theme and every icon changes drawing. Names and props stay the same, and Duotone's second layer takes any colour.",
      "Animated icons play on hover or from a parent's ref, and stay still with Reduce Motion.",
      "React, React Native and plain SVG are built from the same sources, so an icon looks the same on every platform.",
    ],
    code: `import {
  BellIcon,
} from "@fabricator-ui/icons/animated"

<BellIcon variant="duotone" />`,
    language: "tsx",
    docs: { href: "/docs/icons", label: "Icons" },
  },
  {
    id: "safe-submenus",
    name: "Safe submenus",
    title: "Menus that know where you're heading",
    lead: "Reaching for a submenu on a diagonal crosses the rows below its trigger, and in most menus each of them steals the submenu. Fabricator watches the direction of the pointer, and while it points at the open submenu, those rows wait.",
    reasons: [
      "Every move is checked against the triangle between the pointer and the submenu's near edge.",
      "Two moves away from it, a press or a 300ms rest hand the rows back, so a change of mind is never ignored.",
      "Dropdown Menu and Context Menu do it with nothing to configure.",
    ],
    code: `<DropdownMenuSub>
  <DropdownMenuSubTrigger>Share</DropdownMenuSubTrigger>
  <DropdownMenuSubContent>
    <DropdownMenuItem>Copy link</DropdownMenuItem>
  </DropdownMenuSubContent>
</DropdownMenuSub>`,
    language: "tsx",
    docs: {
      href: "/docs/components/dropdown-menu",
      label: "Dropdown Menu",
    },
  },
] as const satisfies readonly Feature[]

export type FeatureId = (typeof FEATURES)[number]["id"]
