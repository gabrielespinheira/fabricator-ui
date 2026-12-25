import type { CompositeId, LessonValues } from "./composite"

type Choices = Record<string, readonly LessonValues[string][]>
type Lesson = {
  description: string
  help: string
  controls: Choices
  parts: CompositeId[]
  original: string | null
}

export const lessons: Record<CompositeId, Lesson> = {
  surface: {
    description: "Arrange a layout or give it depth.",
    help: "Change the padding and watch the inner corners follow the outer curve. Adjust the top layer’s elevation or invert the stack.",
    controls: {
      level: [5, 0, 1, 2, 3, 4, 6, 7, 8],
      shape: ["squircle", "rounded", "pill"],
      padding: [2, 1, 3, 4],
      invert: [false, true],
    },
    parts: ["surface"],
    original: null,
  },
  group: {
    description: "Share a selection across related controls.",
    help: "Build tabs from Buttons and Surfaces. Group links each button to its panel. Move focus with the arrow keys and press Enter to select. Switch to single or multiple to share a pressed state without panels.",
    controls: {
      selection: ["tabs", "single", "multiple"],
      initialTab: ["Design", "Code", "Activity"],
    },
    parts: ["group", "surface", "button", "text"],
    original: null,
  },
  text: {
    description: "Give text a role and edit it in place.",
    help: "Choose a heading or paragraph and change its visual style independently. Click the title to edit it. Enter saves and Escape cancels.",
    controls: {
      as: ["p", "h1", "h2", "h3", "h4", "span"],
      variant: ["h3", "h1", "h2", "h4", "lg", "base", "sm", "xs"],
      editable: [true, false],
    },
    parts: ["text"],
    original: null,
  },
  icon: {
    description: "Render a static or animated Fabricator icon.",
    help: "Change the size with Stroke set to Auto. Small icons get a heavier stroke to stay legible. Tap or hover over an animated icon to play it.",
    controls: {
      set: ["outline", "solid", "duotone", "animated"],
      size: [32, 12, 16, 20, 24, 40, 48],
      strokeWidth: ["auto", 1, 1.5, 2, 2.5, 3],
    },
    parts: ["icon"],
    original: null,
  },
  image: {
    description: "Reserve space for a photo and choose its crop.",
    help: "Reserve space for a photo before it loads. Change the frame ratio, then compare cropping the photo with fitting it inside the frame.",
    controls: {
      fit: ["cover", "contain"],
      ratio: ["16/9", "1/1", "3/2"],
      position: ["center", "left", "right"],
    },
    parts: ["image"],
    original: null,
  },
  button: {
    description: "Perform an action or follow a link.",
    help: "Save a project with a press, or give the same button an href to turn it into a link. Try opening that link in a new tab.",
    controls: {
      variant: [
        "default",
        "outline",
        "ghost",
        "secondary",
        "destructive",
        "link",
      ],
      size: ["default", "xs", "sm", "lg"],
      link: [false, true],
      disabled: [false, true],
    },
    parts: ["icon", "button"],
    original: null,
  },
  input: {
    description: "Compose a text field or a choice control.",
    help: "Change Type to step through numbers, reveal a password or resize a textarea. Choose Tel to try a different country code and number format.",
    controls: {
      type: [
        "text",
        "email",
        "password",
        "search",
        "textarea",
        "switch",
        "checkbox",
        "radio",
        "select",
        "number",
        "tel",
        "url",
      ],
      hideLabel: [false, true],
      invalid: [false, true],
      disabled: [false, true],
    },
    parts: ["input", "icon", "text", "button"],
    original: null,
  },
  float: {
    description: "Place a layer by an anchor or along a boundary.",
    help: "Position a notice inside the photo, beside its button or against the browser window. Choose Viewport and scroll to see it stay in place.",
    controls: {
      relativeTo: ["parent", "anchor", "viewport"],
      placement: ["bottom", "right", "top", "left"],
      align: ["center", "start", "end"],
      gap: [12, 6, 20],
    },
    parts: ["float", "surface", "text", "button", "icon", "image"],
    original: null,
  },
  motion: {
    description: "Set a rhythm for everything inside a region.",
    help: "Combine effects on the same text. Try Rise with Blur, then replay the entrance by word or by character.",
    controls: {
      speed: ["smooth", "default", "snappy", "instant"],
      effect: [
        "rise",
        "blur",
        "fade",
        "scale",
        "slide",
        "flip",
        "mask",
        "scramble",
      ],
      by: ["character", "word", "text"],
    },
    parts: ["motion", "text", "button"],
    original: null,
  },
  drag: {
    description: "Move a piece inside a bounded space.",
    help: "Pick a look for the moving note, then drag it or use the arrow keys. Escape cancels a drag. Home returns the note to the center.",
    controls: {
      axis: ["both", "x", "y"],
      appearance: ["lift", "ghost", "outline"],
      disabled: [false, true],
    },
    parts: ["surface", "text", "drag"],
    original: null,
  },
  drop: {
    description: "Receive local files or a dragged item by its ID.",
    help: "Choose Target to highlight a whole row or Line to insert above or below it. Files lets you pick local files without uploading them.",
    controls: {
      mode: ["files", "target", "line"],
      allowed: ["image/*", "application/pdf"],
      multiple: [false, true],
    },
    parts: ["drop", "drag", "icon", "text", "surface", "button"],
    original: null,
  },
  sort: {
    description: "Let people rearrange a list by hand.",
    help: "Move a grip with the arrow keys or drag the whole item. Try a grid, pin the first item or let the preview travel outside the list.",
    controls: {
      axis: ["y", "x", "grid"],
      trigger: ["handle", "item"],
      bounded: [true, false],
      pinned: [false, true],
    },
    parts: ["surface", "text", "sort", "scroll"],
    original: null,
  },
  scroll: {
    description: "Keep a long region inside its allotted space.",
    help: "Browse a collection in a bounded area. Switch axes to turn rows into a filmstrip and toggle the fade at its edges.",
    controls: { axis: ["y", "x"], fade: [true, false], fadeSize: [48, 24, 80] },
    parts: ["scroll", "text", "image"],
    original: null,
  },
  fade: {
    description: "Tint or blur the background behind a panel.",
    help: "Set a tint and adjust its strength independently of blur. Close the panel to compare the original photo.",
    controls: {
      strength: [0.5, 0, 0.2, 0.8],
      blur: [6, 0, 14],
      color: ["black", "navy", "plum"],
    },
    parts: ["fade", "float", "surface", "button", "image", "text"],
    original: null,
  },
  resize: {
    description: "Give a panel a handle and size limits.",
    help: "Pull the curved corner or use the arrow keys. Change the corner to anchor the opposite side. Try resizing both dimensions with snapping on.",
    controls: {
      axis: ["both", "x", "y"],
      position: ["bottom-right", "bottom-left", "top-right", "top-left"],
      snap: [false, true],
    },
    parts: ["resize", "surface", "icon", "text", "image", "fade"],
    original: null,
  },
  swipe: {
    description: "Turn a directional gesture into one action.",
    help: "Swipe through the mountains or use the arrows. Motion follows the direction of travel. Change the minimum distance to trigger a swipe.",
    controls: {
      axis: ["x", "y"],
      threshold: [40, 20, 80],
      cursor: ["grab", "move", "pointer"],
      disabled: [false, true],
    },
    parts: ["swipe", "motion", "surface", "image", "button", "text", "icon"],
    original: null,
  },
  "context-menu": {
    description: "Run an action on the item that opened the menu.",
    help: "Give several items the same menu. Right-click or long press either document and choose Pin. The action knows which document you pressed.",
    controls: { disabled: [false, true], destructive: [false, true] },
    parts: ["surface", "text", "button", "icon", "context-menu"],
    original: null,
  },
  avatar: {
    description: "Use one shape for a portrait and its fallback.",
    help: "Switch to initials to see the same space stay reserved when the photo fails. Add another portrait by arranging two copies in a row. The full Avatar also coordinates grouped portraits.",
    controls: {
      shape: ["squircle", "rounded", "pill"],
      initials: [false, true],
    },
    parts: ["text", "image"],
    original: "avatar",
  },
  card: {
    description: "Lay out a project cover and its details.",
    help: "Start with a Surface. Place the cover above the title, then put the bookmark beside the text. Change the elevation to see how this layout fits on different backgrounds. Saving stays local.",
    controls: { level: [3, 1, 5], cover: [true, false] },
    parts: ["surface", "text", "icon", "image", "button"],
    original: "card",
  },
  "search-input": {
    description: "Add search and clear actions to a text field.",
    help: "Start with a controlled Input. Put a search icon at the start and a clear action at the end. Clear keeps focus in the field. Try an empty value. No search request is sent.",
    controls: { shape: ["squircle", "rounded", "pill"] },
    parts: ["surface", "icon", "button", "input"],
    original: "input-group",
  },
  tooltip: {
    description: "Place a short hint beside an action.",
    help: "Focus or hover the button. Float follows the trigger, points an arrow at it and dismisses the hint on Escape. Motion fades the hint in and out. Try a different side. Use Tooltip for production hover delays and pointer travel.",
    controls: { placement: ["top", "right", "bottom", "left"] },
    parts: ["surface", "text", "button", "float", "motion"],
    original: "tooltip",
  },
  "tab-strip": {
    description: "Reorder saved views without changing the open view.",
    help: "Press a view to select it. Drag a view to move it, or focus one and press Alt+Shift with an arrow key. Right-click a title to move it to the front. These are pressed buttons. Tab Strip adds panels, pinning and document history.",
    controls: { speed: ["snappy", "smooth", "instant"] },
    parts: ["group", "button", "motion", "sort", "scroll", "context-menu"],
    original: "tab-strip",
  },
  drawer: {
    description: "Build a drawer from a raised surface.",
    help: "Read the document, resize the panel with its grip and close it. Switch edges to change the resize axis. This non-modal preview stays within its frame. Use Drawer for modal focus, dismissal and background isolation.",
    controls: {
      extended: [true, false],
      edge: ["bottom", "right"],
      strength: [0.35, 0.15, 0.65],
      enter: ["slide", "fade"],
      speed: ["smooth", "snappy", "instant"],
    },
    parts: [
      "surface",
      "text",
      "icon",
      "image",
      "button",
      "float",
      "motion",
      "scroll",
      "fade",
      "resize",
    ],
    original: "drawer",
  },
  carousel: {
    description: "Move between images one at a time.",
    help: "Swipe horizontally or use the arrow buttons. Keep the index within the list and announce the new position. Try a fade instead of a slide. This example stops at each end.",
    controls: { enter: ["slide", "fade"] },
    parts: ["surface", "text", "icon", "image", "button", "motion", "swipe"],
    original: "carousel",
  },
  kanban: {
    description: "Move tasks between two lanes.",
    help: "Drag a card to the other lane, or focus it and press Space, an arrow key and Space again. Lanes that accept the card light up while it moves. Turn on Lock destination to see a rejected move. The board keeps a local lane ID and omits filtering, virtual rows and persistence.",
    controls: { locked: [false, true] },
    parts: ["surface", "text", "drag", "drop"],
    original: "kanban",
  },
}

export const drawerSteps = [
  {
    title: "Surface",
    help: "Compare levels of elevation on the same background.",
    controls: { level: [5, "clear", 0, 3] },
  },
  {
    title: "Content",
    help: "A second Surface keeps the action visible as the document scrolls.",
    controls: { extended: [true, false] },
  },
  {
    title: "Float",
    help: "Dock the panel to the bottom or right of the frame.",
    controls: { edge: ["bottom", "right"] },
  },
  {
    title: "Fade",
    help: "Dim the scene behind the panel without changing the text.",
    controls: { strength: [0.35, 0.15, 0.65] },
  },
  {
    title: "Resize",
    help: "Drag the grip or focus it and use the arrow keys.",
    controls: { edge: ["bottom", "right"] },
  },
  {
    title: "Motion",
    help: "Close and reopen the drawer to compare transitions.",
    controls: {
      enter: ["slide", "fade"],
      speed: ["smooth", "snappy", "instant"],
    },
  },
] as const
export type DrawerStep = (typeof drawerSteps)[number]["title"]
