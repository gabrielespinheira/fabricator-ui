import { getTokenFile, SHARED_TOKEN_FILES } from "@/scripts/native-registry"
import { type Registry } from "@fabricator-ui/setup/schema"

import { docs } from "./shared"

const tokenFile = (name: string) => ({
  path: getTokenFile(name),
  type: "registry:lib" as const,
})

// What every native component builds on.
export const foundationItems: Registry["items"] = [
  {
    name: "index",
    type: "registry:item",
    title: "React Native setup",
    description:
      "What every native component needs: Uniwind, Reanimated, gestures, safe areas, Inter and icons.",
    dependencies: [
      "uniwind@^1.14.1",
      "tailwindcss@4",
      "class-variance-authority",
      "cn",
      "react-native-reanimated",
      "react-native-worklets",
      "react-native-gesture-handler",
      "react-native-safe-area-context",
      "react-native-svg",
      "expo-font",
      "@expo-google-fonts/inter",
      "@fabricator-ui/icons-react-native",
      "@fabricator-ui/theme",
      "@rn-primitives/portal",
      "@rn-primitives/slot",
    ],
    registryDependencies: ["@fabricator/utils", "@fabricator/fabricator-root"],
  },
  {
    name: "utils",
    type: "registry:lib",
    title: "Utils",
    dependencies: ["cn"],
    files: [{ path: "lib/utils.ts", type: "registry:lib" }],
  },
  {
    name: "motion",
    type: "registry:lib",
    title: "Motion",
    description: "Motion by role, read from the theme's tokens.",
    dependencies: ["cn", "react-native-reanimated", "uniwind@^1.14.1"],
    files: [
      { path: "lib/motion.ts", type: "registry:lib" },
      { path: "lib/motion-tokens.ts", type: "registry:lib" },
      { path: "lib/press-wash.tsx", type: "registry:lib" },
      tokenFile("css-object"),
      tokenFile("motion"),
      // The motion tokens retime their springs with it.
      { path: "lib/spring-model.ts", type: "registry:lib" },
      { path: "lib/motion-policy.ts", type: "registry:lib" },
    ],
  },
  {
    name: "network",
    type: "registry:lib",
    title: "Network policy",
    description:
      "Whether to spare the connection, as FabricatorRoot's network prop says, for the whole app.",
    files: [{ path: "lib/network.ts", type: "registry:lib" }],
  },
  {
    name: "native-theme",
    type: "registry:lib",
    title: "Look",
    description:
      "applyLook and patchLook: change surface, colour roles, shape, density and motion at runtime.",
    dependencies: ["uniwind@^1.14.1"],
    files: [
      ...SHARED_TOKEN_FILES.map((path) => ({
        path,
        type: "registry:lib" as const,
      })),
      { path: "lib/apply-look.ts", type: "registry:lib" },
      { path: "lib/spring-model.ts", type: "registry:lib" },
    ],
  },
  {
    name: "fabricator-root",
    type: "registry:ui",
    title: "Fabricator Root",
    description:
      "Wraps the app once: the theme, gestures, the keyboard, safe-area classes, the sizes for this device and the place overlays render.",
    dependencies: [
      "@fabricator-ui/icons-react-native",
      "@rn-primitives/portal",
      "react-native-gesture-handler",
      "react-native-keyboard-controller",
      "react-native-safe-area-context",
      "uniwind@^1.14.1",
    ],
    registryDependencies: [
      "@fabricator/network",
      "@fabricator/density",
      "@fabricator/feedback",
      "@fabricator/native-theme",
    ],
    files: [{ path: "ui/fabricator-root.tsx", type: "registry:ui" }],
    meta: docs("fabricator-root"),
  },
  {
    name: "text",
    type: "registry:ui",
    title: "Text",
    description:
      "Headings h1 to h6 and four text sizes in the shared styles; it also follows the theme and the control it sits in.",
    dependencies: [
      "@fabricator-ui/icons-react-native",
      "class-variance-authority",
      "cn",
      "react-native-reanimated",
      "uniwind@^1.14.1",
    ],
    registryDependencies: ["@fabricator/motion"],
    files: [
      { path: "ui/text.tsx", type: "registry:ui" },
      { path: "lib/text-children.ts", type: "registry:lib" },
      { path: "lib/data-variants.ts", type: "registry:lib" },
      { path: "lib/motion-tokens.ts", type: "registry:lib" },
      { path: "lib/icon-stroke.ts", type: "registry:lib" },
    ],
    meta: docs("text"),
  },
  {
    name: "density",
    type: "registry:lib",
    title: "Density",
    description:
      "DensityProvider sets compact, default or spacious for everything inside it, including the overlays it opens.",
    dependencies: ["uniwind@^1.14.1"],
    files: [
      { path: "ui/density.tsx", type: "registry:ui" },
      { path: "lib/density-scale.ts", type: "registry:lib" },
      { path: "lib/motion-tokens.ts", type: "registry:lib" },
      tokenFile("css-object"),
      tokenFile("density"),
      tokenFile("type-scale"),
      tokenFile("density-variables"),
      tokenFile("radius"),
    ],
    meta: {
      links: {
        docs: "https://fabricator.sharphaw.com/docs/foundations/density",
      },
    },
  },
  {
    name: "button",
    type: "registry:ui",
    title: "Button",
    description: "Displays a button, or a component that looks like a button.",
    dependencies: [
      "@fabricator-ui/icons-react-native",
      "@rn-primitives/slot",
      "class-variance-authority",
      "cn",
      "react-native-reanimated",
    ],
    registryDependencies: [
      "@fabricator/density",
      "@fabricator/feedback",
      "@fabricator/motion",
      "@fabricator/overlay-model",
      "@fabricator/render",
      "@fabricator/spinner",
      "@fabricator/text",
    ],
    files: [{ path: "ui/button.tsx", type: "registry:ui" }],
    meta: docs("button"),
  },
  {
    name: "use-mobile",
    type: "registry:hook",
    title: "useIsMobile",
    files: [{ path: "hooks/use-mobile.ts", type: "registry:hook" }],
  },
  {
    name: "use-content-width",
    type: "registry:hook",
    title: "useContentWidth",
    description:
      "Container queries for React Native: a view's own width, compared with Tailwind's container sizes.",
    files: [{ path: "hooks/use-content-width.ts", type: "registry:hook" }],
  },
  {
    name: "feedback",
    type: "registry:lib",
    title: "Feedback",
    description:
      "The hook controls call when they're used. It does nothing until <SoundEffects /> is mounted.",
    files: [{ path: "lib/feedback.ts", type: "registry:lib" }],
  },
  {
    name: "sounds",
    type: "registry:component",
    title: "Sounds",
    description:
      "<SoundEffects /> turns on the shared sounds and optional haptics.",
    dependencies: [
      "expo-asset",
      "expo-audio",
      "expo-file-system",
      "expo-haptics",
    ],
    registryDependencies: ["@fabricator/feedback"],
    files: [
      { path: "lib/sound-recipes.ts", type: "registry:lib" },
      { path: "lib/sound-synth.ts", type: "registry:lib" },
      { path: "lib/sounds.ts", type: "registry:lib" },
      { path: "lib/sounds-model.ts", type: "registry:lib" },
      { path: "components/sound-effects.tsx", type: "registry:component" },
    ],
    meta: docs("sounds"),
  },
  {
    name: "fluid-hover",
    type: "registry:lib",
    title: "Fluid Hover",
    description:
      "One highlight that glides to the row under the finger, and a selection background that slides between selected rows.",
    dependencies: [
      "@rn-primitives/hooks",
      "cn",
      "react-native-gesture-handler",
      "react-native-reanimated",
      "react-native-worklets",
    ],
    registryDependencies: ["@fabricator/feedback", "@fabricator/motion"],
    files: [
      { path: "lib/fluid-hover.tsx", type: "registry:lib" },
      { path: "lib/fluid-hover-model.ts", type: "registry:lib" },
    ],
  },
  {
    name: "menu-stagger",
    type: "registry:lib",
    title: "Menu stagger",
    description:
      "Brings a menu's rows in as one top-to-bottom sequence across its groups, labels and rules as it opens, on the fade spring.",
    dependencies: ["react-native-reanimated", "uniwind@^1.14.1"],
    registryDependencies: ["@fabricator/motion"],
    files: [
      { path: "lib/menu-stagger.tsx", type: "registry:lib" },
      { path: "lib/menu-stagger-model.ts", type: "registry:lib" },
    ],
  },
  {
    name: "bottom-bar",
    type: "registry:lib",
    title: "Bottom Bar",
    description:
      "The bottom of a phone screen as one slot: the App Shell's tab bar steps aside while a part such as the Editor's formatting bar claims it.",
    files: [{ path: "lib/bottom-bar.tsx", type: "registry:lib" }],
  },
  {
    name: "sortable",
    type: "registry:lib",
    title: "Sortable",
    description:
      "The one drag-and-drop adapter: a long press starts a drag, and neighbours slide aside.",
    dependencies: ["react-native-gesture-handler", "react-native-reanimated"],
    registryDependencies: ["@fabricator/motion"],
    files: [
      { path: "lib/sortable.tsx", type: "registry:lib" },
      { path: "lib/sortable-model.ts", type: "registry:lib" },
    ],
  },
  {
    name: "app-shell-model",
    type: "registry:lib",
    title: "App Shell Model",
    description:
      "The App Shell's navigation, tabs and panels as plain data and rules. Shared with web apps.",
    files: [{ path: "lib/app-shell-model.ts", type: "registry:lib" }],
  },
  {
    name: "sidebar-model",
    type: "registry:lib",
    title: "Sidebar Model",
    description: "The Sidebar's plain data and rules. Shared with web apps.",
    files: [{ path: "lib/sidebar-model.ts", type: "registry:lib" }],
  },
  {
    name: "render",
    type: "registry:lib",
    title: "Render",
    description:
      "The render and asChild composition props, as the website's components have them.",
    dependencies: ["@rn-primitives/slot"],
    files: [{ path: "lib/render.tsx", type: "registry:lib" }],
  },
]
