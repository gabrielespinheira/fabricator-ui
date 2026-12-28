# Notice

Fabricator UI is built on [shadcn/ui](https://github.com/shadcn-ui/ui) by shadcn, used under the MIT License.

- The component registry (`apps/web/registry`), examples (`apps/web/examples`), style maps (`apps/web/registry/styles`), the registry build script and large parts of the documentation website are derived from `shadcn-ui/ui` (`apps/v4`), last synced at commit `295a1f114a138f23b5dfee0e0c6812394dfeb90c` (2026-10-02). Fabricator UI has been a hard fork since version 0.12.0 and no longer tracks upstream.
- The registry schemas, icon metadata, preset codec, style expansion, Tailwind utilities and source starters adapt MIT-licensed code from [shadcn/ui 4.24.1](https://github.com/shadcn-ui/ui/tree/a3ba5d44947e53034ac124f728e20b3b5b20e53f). The Message Scroller controller and geometry come from the React primitive in the same tree. The syntax-tree transforms for icons, fonts, menus and render props adapt [4.12.0](https://github.com/shadcn-ui/ui/tree/shadcn%404.12.0). Fabricator UI maintains these implementations here.

The original copyright notice is preserved in [`LICENSE.md`](LICENSE.md).

SwiftUI Calendar selection rules are adapted from [React DayPicker](https://github.com/gpbl/react-day-picker), MIT License, Copyright (c) 2014-2026 Giampaolo Bellavite <io@gpbl.dev> and contributors. Its MIT permission and warranty terms are the same terms preserved in `LICENSE.md`.

Fabricator UI is an independent project and is not affiliated with or endorsed by shadcn or Vercel.

Fabricator Icons (`packages/icons*`) vendors the outline icons of [Lucide](https://lucide.dev) (ISC License, Copyright (c) 2026 Lucide Icons and Contributors; some icons derive from [Feather](https://feathericons.com), MIT License, Copyright (c) 2013-present Cole Bemis) in `packages/icons-core/sources/lucide/`, and ports parts of Lucide's build tooling. Brand mark geometry comes from [Simple Icons](https://simpleicons.org), [gilbarbara/logos](https://github.com/gilbarbara/logos) through [Iconify](https://iconify.design), and official brand assets. The brand colour resolution is shared with SharpOS. The marks are trademarks of their owners. See `packages/icons/BRANDS.md` for each mark's sources, licences, guidelines and required credits. The animations in `@fabricator-ui/icons/animated` come from [lucide-animated](https://lucide-animated.com) (MIT License, Copyright (c) 2024-2026 pqoqubbw), vendored in `packages/icons-core/sources/animated/`.

The React Native components (`apps/web/registry/native`) are built on [RN Primitives](https://github.com/roninoss/rn-primitives) (MIT) and style themselves with [Uniwind](https://github.com/uni-stack/uniwind) (MIT). [React Native Reusables](https://github.com/founded-labs/react-native-reusables) (MIT) was the reference for how shadcn's patterns translate to React Native.

The Canvas (`registry/fabricator/shared/ui/canvas*.tsx`) draws with [React Flow](https://reactflow.dev) (`@xyflow/react`, MIT License, Copyright (c) 2019-2026 webkid GmbH). Its edge path geometry (`registry/fabricator/shared/lib/canvas-geometry.ts`) is ported from React Flow's `@xyflow/system` under the same licence. The Canvas hides React Flow's attribution link and credits it here and on its docs page.

The Color Picker (`registry/fabricator/*/ui/color-picker.tsx`, `registry/fabricator/shared/lib/color-model.ts`) is adapted from the Color Picker of [Fluid Functionalism](https://www.fluidfunctionalism.com) (MIT License, Copyright (c) 2026 Micka Touillaud).

The Video Player's demo clip (`apps/web/public/media/sintel-trailer.*`) is the trailer for [Sintel](https://durian.blender.org), Copyright (c) Blender Foundation, used under [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). It is re-encoded, with a poster frame taken from it and captions transcribed from its dialogue, with a Portuguese translation. The Audio Player's demo (`sintel-trailer.m4a`, `sintel-trailer-cover.jpg`) is its soundtrack and a square frame from it.

The file and folder icons in the `/files` entries are original Fabricator artwork. Some redraw the logo of the product a file belongs to; those logos are trademarks of their owners, and their use here does not imply affiliation or endorsement. The filename and folder name associations are derived from [Charmed Icons](https://github.com/littensy/charmed-icons) v0.10.0 (MIT License, Copyright 2024 Littensy) and live in `packages/icons-core/sources/files/metadata.json`. Its full licence is included in each icon package's `LICENSE.md`.
