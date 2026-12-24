# Styles

How the Fabricator foundations are made: the token modules, the colour, motion and density systems behind them, the look a project installs with, and excluded items. The rules for using them in a component (which token, which state recipe, the source layout, the preview loop) are in the root [`COMPONENTS.md`](../COMPONENTS.md); a component's look is specified by the comments in its style map. The root [`DESIGN.md`](../DESIGN.md) is the guide new projects receive: it changes only when a rule for designing products changes (which component a screen calls for, layout, what a colour means), never for a component's internal look, timings or platform details.

## Where things live

| What                       | Where                                                                                       |
| -------------------------- | ------------------------------------------------------------------------------------------- |
| A component's look         | `registry/styles/fabricator/<component>.css`, under `/* MARK: <Component> */`               |
| Foundations and palette    | `registry/fabricator/foundations.ts` (new token names; the palette writes the shadcn names) |
| Colour roles               | `registry/fabricator/color-roles.ts`                                                        |
| Motion                     | `registry/fabricator/motion.ts`                                                             |
| Density                    | `registry/fabricator/density.ts`                                                            |
| Radius and shapes          | `registry/fabricator/radius.ts`                                                             |
| Loader                     | `registry/fabricator/loader.ts`                                                             |
| Scroll fades               | `registry/fabricator/scroll-fade.ts`                                                        |
| Code colours               | `registry/fabricator/syntax-colors.ts`                                                      |
| Behaviour                  | `registry/bases/<base>/ui/<component>.tsx`, shared files in `registry/fabricator/shared/`   |
| Extra items and exclusions | `registry/fabricator/registry.ts`                                                           |

Paths are under `apps/web/`. `style-fabricator.css` and `app/fabricator.css` are generated.

## Surfaces

- `foundations.ts` defines an eight-level ladder plus `surface-0` (a screen that stands alone, no shadow). Light: level 1 #FAFAFA, level 2 #FCFCFC, white from 3 up. Dark: each level a step lighter, `oklch(0.205)` to `oklch(0.402)`; `surface-0` is `oklch(0.175)`.
- `--shadow-N` is a 1px ring in `--shadow-color` (6% black) plus N−1 drops of 1, 3, 6, 12, 24, 48 and 96px, each with a negative spread of half its blur. Dark adds an inset top highlight and an outer black ring. The ring is why surfaces carry no border.
- `surface-tint.ts` computes every level from `--surface-hue` and `--surface-chroma` (0 by default). Light tints from 44% of the chroma at the page to 21.5% at level 8 and lowers lightness as chroma grows; `--muted-foreground` darkens with it to stay AA. Dark keeps its lightness and tapers the tint from 90% to 55%. Every level stays in sRGB up to the maximum chroma (0.04), which `__tests__/surface-tint.test.ts` checks.
- The `fabricator` preset writes `background`, `card`, `popover`, `sidebar`, `muted` and `muted-foreground` as literals; the site and a tinted look link them to the surfaces (`SURFACE_PALETTE_LINKS`). Interaction tokens (`hover`, `active`, `--overlay`, `--focus-ring`) live beside them.

## Colour

- OKLCH, defined for `:root` and `.dark`. Every foreground/background pair meets WCAG 2.2 AA (4.5:1 text, 3:1 UI and large text); the contrast check enforces it.
- Six roles (`primary`, `secondary`, `info`, `success`, `warning`, `destructive`), each from `--<role>-hue` and `--<role>-chroma` through one recipe. Primary and secondary take any hue; statuses stay in their family (`ROLE_HUE_RANGES`), clamped in CSS too.
- Chart series take `--chart-series-1` to `--chart-series-8` (`registry/fabricator/chart-colors.ts`), literal per mode and independent of the roles, so retinting a role never repaints a series. `__tests__/chart-colors.test.ts` holds them to the data-viz checks: a lightness band and chroma floor per mode, ΔE ≥ 8 between neighbours under simulated protanopia and deuteranopia and ≥ 15 in normal vision, and 3:1 on the page and the card. Change a slot only with that test green.

## Motion

By role, never milliseconds; the roles and how a component uses them are in [COMPONENTS.md](../COMPONENTS.md#motion).

- Two springs, CSS `linear()` curves sampled from `getSpringSamples` per speed, which native interpolates too. `ease-bounce` overshoots: layout that should feel physical (accordion items). `ease-settle` springs without a visible overshoot (damping ratio 0.84): layout that follows the pointer and mustn't wobble (an avatar group parting). Everything else keeps its curve.
- Springs for what follows the pointer or can be interrupted: `motion.ts` names seven (`follow`, `settle`, `soft`, `lead`, `trail`, `pop`, `fade`) as stiffness and damping, the default values from the Motion Studies at designbookmark.com/motion, and writes them as `--motion-spring-<name>: <stiffness> <damping>` plus `--motion-stagger`. Speeds retime them with the same damping ratio (`retimeSpring`); `instant` damps them critically. `shared/lib/spring-model.ts` steps them (semi-implicit Euler, substeps, velocity kept on retarget); Fluid Hover's overlays move each edge on `lead` or `trail`. Each spring also has a CSS form, `--motion-spring-<name>-duration` and `--motion-ease-<name>-spring` (`sampleSpring`: settle within 0.5 %, 40 samples), behind the `duration-<name>-spring` and `ease-<name>-spring` utilities; `motion-stagger` staggers rows by the place `menu-stagger` writes (`--motion-stagger-index`, out of `--motion-stagger-count`), falling back to `sibling-index()`; the steps shrink once a menu would run past four of them (`MENU_STAGGER_SPREAD`). The names put `spring` last because `ease-spring` is a retired alias the motion usage test rejects. React Native reads the same values from `motion.ts` by `--motion-speed` (`useMotionSprings`) and hands them to `withSpring`.
- Charts draw in once on the `reveal` role (700ms at the default speed, none at `instant`) and morph on `move`. Text Motion plays each piece on `reveal` and staggers by a share of it, so a speed retimes the whole sequence (`shared/ui/text-motion.tsx`). Their JavaScript tween reads `--motion-reveal`, `--motion-move`, the curves and `--motion-scale` from the element, so a scoped speed retimes them (`shared/ui/chart-kit.tsx`).
- Full-page theme changes use `--motion-theme` (700ms by default) with `--motion-ease-theme` (the reference Material curve, `cubic-bezier(0.4, 0, 0.2, 1)`); icon swaps keep the move timing. `circle-blur` blurs the incoming page from 8px to zero across the full reveal; polygon masks feather the edge while keeping content sharp.
- Speeds `smooth` (about 1.5× default, expo-out entrances, popups slide through a 2px blur), `default`, `snappy` (about ¾) and `instant` (fades only) each set every token; `look.ts` writes the chosen one into `:root`.
- Reduce Motion is the `off` speed on `:root`, marked important so it also beats a region's `data-motion` (`MOTION_SCOPES` in `motion.ts`). `--motion-essential-scale` times what must keep moving (spinners, Progress's sweep, the loader's pen): it stays 1 under Reduce Motion and is 0 only for `off`. `animate-spin` follows it and `animate-pulse` follows `--motion-scale`.
- `prefers-reduced-transparency` removes every backdrop filter in the base layer (`foundations.ts`); a component that is see-through under its blur gives itself a solid fill in its style map.
- `meter-fill` draws a fill as a full-width bar translated into its track by `--meter-fill` (0% to 100%), so a changing value moves on the compositor. The track clips it.
- `__tests__/motion-usage.test.ts` fails on fixed durations, literal curves, fixed zooms and retired tier names (`duration-fast`, `ease-spring`), which survive only as consumer aliases.

## Density

Sizes come from the density, never fixed pixels; the token table and how a component uses it are in [COMPONENTS.md](../COMPONENTS.md#density).

- `density.ts` defines the three scales, each token named after its default value. They are CSS variables rather than theme keys because class merging only knows arbitrary values.
- React Native resolves its own rungs per device (`registry/native/lib/density-scale.ts`): a phone's default is the spacious scale, a tablet's 40pt controls with phone text.
- `__tests__/density-usage.test.ts` fails on fixed control heights, text sizes and icon sizes.
- Icons that identify an action or object are never under 16px (`DENSITY_ICON_MIN`): `--density-icon-16` and up are floored there at every density, and `density.test.ts` holds it. The one exception is the extra-small Button, a fixed 24px floor at every density, which pins its icons to 14px (12px trailing) beside 12px text on web and native. Icons that only mark something (breadcrumb separators, small chevrons, badges, metadata, a Kbd keycap, an indicator's check) may use `--density-icon-14` or a smaller fixed size.
- Icon strokes follow the icon's size. `density.ts` writes `--density-icon-stroke-<step>` (the stroke Fabricator Icons picks for that step's size, `getIconStroke`; `density.test.ts` holds them equal), and the style maps set `[stroke-width:var(--density-icon-stroke-<step>)]` on the icons they size, plus `0.25` for hover, lit and selected states. Media and artwork icons (players, Empty, File Upload) keep 1.75. React Native leaves the stroke to the icon and adds the quarter unit with `useIconStroke` (`lib/icon-stroke.ts`).
- Disclosure chevrons (Select, Combobox, Multi-select and Native Select triggers, submenu arrows, Accordion, Navigation Menu, a sidebar row's trailing chevron) are marks: `--density-icon-14` at `--density-icon-stroke-14`, steady while their row is hovered or lit. On React Native, `useChevronIcon` gives the same size and stroke.
- Sidebar rows draw their leading icon at `--density-icon-20`, with the same stroke resting, hovered and selected, and Tab Strip tabs at `--density-icon-16` (`-18` pinned). Density sets the icon slot, and the icon package scales the artwork inside it.
- Input-group actions use the action step. Pagination uses matching marks with labels and matching action icons without labels. Tab and chip close marks use `--density-icon-12` inside a target at least 24px square on web. A Card list pairs its 18 step with `--density-icon-stroke-18` and centers the lead on the first title line. A menu's trailing check uses the steady mark step, centered in the reserved action-width column. Alert status icons center on the first line at each density. Badge icons follow the mark step and leave explicitly sized artwork alone.

## Loader

How placeholders look while content loads: `skeleton` (default) or `blueprint`. Plan: [`plans/blueprint-loader.md`](plans/blueprint-loader.md). The Blueprint component is documented on the same Loader page; its drawing is one canvas painted per frame from geometry read once (`blueprint-model`'s segments), never SVG rewritten per frame, and its ink and pen match the loader's `INK` and `PEN`.

- `loader.ts` defines both as the same set of `--loader-*` tokens, the `data-loader` switches, `loader-<name>` utilities, the pen's `@property` angles and the trace's keyframes. A token can't hold the trace's mask: `var()` in a custom property resolves where it is defined, so the conic mask lives in the style maps, on the element the angles animate. Skeleton reads them on two layers: it is a size container named `loader`, and its `::before` (the block) and `::after` (the pen) query its height, so a placeholder up to 3.5rem (a control) takes the `--loader-control-*` tokens and a taller one (layout) the plain ones. The block's top and left hairline is an inset shadow in `--loader-edge` (`--loader-control-edge` for a control), both `var(--skeleton-edge)` except a blueprint control's, which is transparent; `--skeleton-edge` is a theme colour, tuned per mode. Reduce Motion stops the block's pulse and keeps the pen, the one sign that something loads. The blueprint is for base components; layout stays the skeleton's block, and so does a chart's loading plot. A placeholder never asks which loader is on; code that must know reads `--loader`.
- The look writes the blueprint tokens into `:root` (`loader=blueprint`); the site sets `data-loader` on `<html>` from its settings.
- React Native skips the tokens (`native-css-variables.test.ts`) and keeps the skeleton; see `parity-exceptions.json`.

## Scroll

`Scroll` and the compatibility `ScrollArea` share the Base UI frame. The frame carries the surface and keyboard outline, and the viewport carries the optional mask. `fade` alone adds no blur elements. `fade="blur"` and the original `ScrollArea` mount the bands below. `Scroll page` keeps the document scroll container. Wheel easing lives in `shared/lib/smooth-scroll.ts` and follows the local move token, motion scale and reduced motion.

Scroll fades cover 30% of the scroll axis, capped at 28 spacing units (112px by default) on web and React Native. On web the optional blur covers the outer three quarters of that ramp and peaks at one spacing unit. Resolve `--edge-blur-size` and `--edge-blur-radius` on the frame and apply them only to the blur strips so nested components keep their own defaults. The frame clips the strips to its corners.

Native browser scrollbars keep their platform width. On fine pointers the thumb uses the nearest overlay and a transparent track, switching to foreground on background at higher contrast. Region tracks and thumbs use density steps. On React Native the indicator follows the resolved fade surface.

### Scroll fades

How content leaves view: it dissolves at a scroller's edge, and past a sticky part, never at a line.

- `scroll-fade.ts` redefines shadcn/tailwind.css's `scroll-fade*` utilities with the same names and variables. Tailwind emits a redefined utility after the upstream one, so the foundations win; `scroll-fade-none` keeps winning because it sorts last. Each edge is one mask layer (layers intersect), drawn on `getFadeRamp`'s smoothstep at full depth and scaled by a registered `--scroll-fade-{t,b,s,e}-strength` (0 to 1) that a scroll timeline animates: ease-out on start edges, ease-in on end edges, so both track how much content is past them. An inactive timeline (nothing overflows) leaves the strength at 0.
- `scroll-fade-inset-{t,b,s,e}-*` keeps an edge solid over a sticky part before its ramp starts. `sticky-fade-{t,b,s,e}` paints the element's own background colour (`background-color: inherit`) in its `::after`, masked on the same curve and shown by `scroll(nearest)`, for scrollers a mask can't reach. `surface-fade-{t,b,s,e}` paints `--surface-fade-color` as the element's background on the same curve, over its last `--surface-fade-size`, with `--surface-fade-wash` on top.
- A painted fade takes the surface under it, never a fixed colour: `sticky-fade` inherits its element's background. An earlier draft redefined `bg-card` and friends to publish a `--current-surface`; that made `@apply bg-background` compile without a theme colour and hid broken installs (`fabricator-init-css.test.ts`), so redefine no core utility. The Data Table's pinned edge cells paint a 48px `surface-fade` on a `::before` beside them, in the table's surface with the row's wash (`--data-table-row-wash`, a colour; the row tint is that colour as an image), shown while rows overflow under them, so a lit row stays lit and no line or shadow is drawn. It stops above the hairline so the rows' lines run on, and body cells clip with `overflow-clip` plus a 48px `overflow-clip-margin` (the ellipsis stays inside; where the margin isn't supported the fade is clipped). An earlier version faded the cell's own padding: too narrow to see, and its translucent hairline doubled the row's line underneath. `surface-fade`'s RTL rule is an ancestor selector (`:where([dir=rtl]) &`) because `&:where()` lands after `::before`; its heads and footer cells add `sticky-fade-b`/`-t`. Painted, not masked: a masked `::before` on every pinned cell doubled the empty frames in the Data Table's fling check. React Native's Card provides its colour through `SurfaceColorProvider` (`registry/native/lib/surface-color.tsx`) and ScrollArea's fade reads it (`pickFadeColor`).
- `scroll-fade-edges` is the four-edge mask with no timeline: a component sets each strength. Scroll Area sets them from Base UI's `data-overflow-{x,y}-{start,end}` (correct in every browser, both axes); Carousel from its own `data-fade-start`/`-end`. Both ease the registered strengths on the move timing.
- `edge-blur-{t,b,s,e}` lays a strip over a faded edge that blurs content into it: ten unmasked backdrop-blur bands (ten empty spans, each a square `overflow: hidden` band around a blur on its `::before` that runs three blur radii past the band's inner side, so the blur reads real content at the boundary instead of mirroring its own edge into a streak on photos; a rounded clipping band makes Chrome draw no blur at all), each reaching less far from the edge, stacking from 1/12 of `--edge-blur-radius` (10px) to all of it in equal ratio steps of about 1.32 (`getEdgeBlurBands`). Each band reaches to where the smoothstep fade hides as much as the band blurs, so solid content stays sharp; bands spread evenly over the strip blurred near-opaque text. Under a squircle clip, Chrome at 2x drops a scroller's content once one area shows 28 bands, so keep the count low. Not one masked blur: Chrome drops a backdrop blur's mask under any rounded `overflow: hidden` ancestor with `corner-shape` (every Squircle card, popover and the docs preview), and inside a masked or filtered ancestor (including `will-change: backdrop-filter`) it paints composited content sharp over the blur. Coarser steps cut lines through text (six bands at 1.74 a step did) and leave faded text sharp near the inner side; no mask variant (`-webkit-mask-box-image`, SVG mask, luminance, `mask-clip`, layer promotion, clip on the strip or root) survives the squircle clip. The strip takes no opacity, filter or mask (each would make it the bands' backdrop root); components fade the bands with `--edge-blur-opacity` and hide the strip with `visibility` so hidden edges paint nothing. Scroll Area puts the strips beside the masked viewport; Carousel inside its masked viewport, where they stay still while the track moves. React Native has no edge blur (parity exception).
- React Native samples the same curve in `registry/native/lib/scroll-fade-model.ts` (`getEdgeFade`, `getHeaderFade`, `getBottomNavFade`) and paints it over the content.
- `__tests__/scroll-fade.test.ts` compiles the utilities against shadcn/tailwind.css to prove the override and the class order.

## Radius

How components use the roles is in [COMPONENTS.md](../COMPONENTS.md#shape).

- `radius.ts` gives each shape a ratio and a base per role (control, surface, panel, mark, card): a corner is `--density-36 × ratio + base`. Rounded: 8px controls, 12px surfaces, 16px panels, 4px marks, half the control height minus 2px for cards (12 / 16 / 20px). Squircle: a quarter of the control height, 14px, 20px, 5px, half plus 2px for cards. Pill: half the control height (a capsule), half plus 4px for surfaces (so a `p-1` popup's capsule rows are concentric), half plus 8px for panels and cards, 6px marks. A card equals the panel at the default density.
- `--radius-card-sm` (a `size="sm"` card: the card corner minus `--density-4`, never below a surface) and `--radius-card-inner` (a tray card's panel: minus its `--density-4` shell) are layered roles like `--radius-nested`.
- The App Shell's inset cards (`--app-shell-card-radius`, also the Sidebar's inset and the rail tracing it) take the surface role, not the panel role: they frame the page, so they stay tighter than the cards inside it. In a macOS window they follow the window's corner instead: the window's continuous corner (about 22px at `superellipse(1.5)` on macOS 27, so 16px times `--radius-corner-scale`) minus the 8px gap. Fullscreen keeps `--radius-surface`.
- The roles (`--radius-control`, `--radius-nested`, `--radius-inner`, `--radius-wrap`, …) are formulas declared on `:root` and again in every density switch and `density-*` utility, because a variable resolves where it is declared; a scope's corners follow its control height.
- Squircle sets `--corner-shape` to a superellipse, which a base-layer rule hands to every element except `rounded-full` ones. Where `corner-shape` is supported (Chromium 139+, Electron) an `@supports` rule draws `superellipse(1.5)` and scales the roles by `SQUIRCLE_CORNER_SCALE` (1.35), because a superellipse reads tighter than a circle of the same radius; elsewhere the base radii draw round, a slightly softer Rounded. Insets are never scaled.
- shadcn's `--radius` and its `--radius-sm` … `--radius-4xl` keep their names and meaning (contract 4) for a project's own classes: 0.5rem, 0.625rem and 0.75rem per shape.
- `SHAPE_CSS` is the runtime switch: `[data-shape="rounded|squircle|pill"]` on `<html>` or any element sets that shape's vars, in the foundations, package and HTML stylesheets alike. The site writes `data-shape` from its settings (it was `data-radius`).
- `__tests__/radius.test.ts` pins the values and the concentric rows; `__tests__/radius-usage.test.ts` fails on Tailwind's rungs and literal radii in the style maps.

## Typography

`type-scale.ts` is the scale: ten styles (`h1`–`h6`, `lg`, `base`, `sm`, `xs`) at five rungs, with tracking per style. A style map sizes text with the three variables of one style, `text-(length:--type-<style>-size) leading-(--type-<style>-leading) tracking-(--type-<style>-tracking)`, or the `type-<style>` utility on web; never a literal size, and never a second scale. One exception: sidebar rows and Tab Strip tabs set their label 1px under its style (`text-[length:calc(var(--type-base-size)-1px)]`), so the larger leading icon carries the row. Group labels and badges keep their style. Web uses rem, unitless leading and em tracking scaled by `--font-tracking`, or by `--font-heading-tracking` (falling back to `--font-tracking`) for `h1`–`h4`, the styles drawn in the heading face; native serializes points. The old role names (`--type-body-*`, `--type-caption-*`, …) and the `--density-text-*` tokens stay as aliases for installed code and specialized geometry (avatar initials, mono code, bottom-nav labels). Update the foundations when copying updated components into an existing installation. Both web bases use the same style map.

Use the 400, 500 and 600 cuts for body, controls and headings. The `weight-*` utilities set the weight alone; optical size follows the font size. Text keeps neutral tracking; only headings tighten. Preserve the configured font family and system fallbacks.

A look's `font` (`typeface.ts`) is Inter, Geist, SF Pro or Noto Sans. Inter, Geist and Noto Sans install through the shadcn `font` param of the same name. SF Pro installs Inter, sets `--font-ui` to the Apple system font in front of it, points `--font-heading` and `body` at `--font-ui`, and sets `--font-tracking: 0` because Apple's renderer tracks the system font itself. A look's `fontHeading` gives `h1`–`h4` another of the four faces: it installs through the shadcn `fontHeading` param (`withInstallFont` maps it, and drops it when the heading needs no file of its own: SF Pro, or the text's font), and SF Pro headings point `--font-heading` at `--font-ui`. Each face keeps its own tracking, so a pairing that mixes SF Pro with another face sets `--font-heading-tracking` (`typefaceCssVars`). A partial payload carries the look's colours only with `only=theme` and its typeface variables only with `only=font`. The site previews the choice with `data-font` on `<html>` (`fabricator-site.css`); `/typeset` previews pairings. The React package and the HTML runtime carry their own `[data-font]` switch (`package-fonts.ts`), with the Fontsource files in [THEME.md](THEME.md#fonts).

`TEXT_RENDERING` enables kerning, automatic optical sizing and grayscale smoothing where supported. The registry and HTML page inherit it from the document. The React package scopes it to its elements. Form controls explicitly follow the page’s text rendering. Native rasterization stays with the platform. Keep muted text above 4.5:1 on every surface, including high dark overlays.

## The look

A project installs with a look (`look.ts`): the settings on `/create`, carried in the init URL and turned into cssVars by `/init` on top of the palette. A package app holds the same look as a theme in `fabricator.theme.ts` and applies it as attributes and seeds instead; that contract is in [THEME.md](THEME.md). Only values that differ from the defaults are written, and `config.style` stays an id the shadcn CLI engine accepts (contract 2).

| Param                     | Values                                       | Writes                                                                       |
| ------------------------- | -------------------------------------------- | ---------------------------------------------------------------------------- |
| `surface`                 | `<hue>_<chroma>` (chroma 0–0.04)             | `--surface-hue`, `--surface-chroma`, and links the palette to the surfaces   |
| `primary` … `destructive` | `<hue>_<chroma>`, statuses clamped to family | `--<role>-hue`, `--<role>-chroma`; links changed shadcn tokens to the recipe |
| `shape`                   | `squircle`, `pill`                           | That shape's radius ratios and bases, `--corner-shape`, shadcn's `--radius`  |
| `motion`                  | `smooth`, `snappy`, `instant`, `off`         | That speed's tokens in `:root` (`off`: `--motion-scale: 0`)                  |
| `density`                 | `compact`, `spacious`                        | That density's tokens in `:root`                                             |
| `font`                    | `geist`, `sf-pro`, `noto-sans`               | The shadcn font (SF Pro: Inter) and, for SF Pro, `--font-ui` and tracking    |
| `fontHeading`             | `inter`, `geist`, `sf-pro`, `noto-sans`      | The shadcn heading font, or `--font-heading: var(--font-ui)` for SF Pro      |

## Excluded items

`FABRICATOR_EXCLUDED_ITEMS` lists upstream-derived items the library leaves out: Native Select (Select replaces it), Menubar and, for now, Chart with the blocks built on it (Dashboard 01 and the two preview blocks). Their source stays in `registry/bases/base/`; the build drops them from the published registry and site indexes and rewrites dependencies to the replacement. Docs demos never use them. `/charts` and Chart docs URLs redirect to `/docs/components`.

## Seeing a change

The preview loops (live CSS, compiled styles, native) are in [COMPONENTS.md](../COMPONENTS.md#seeing-a-change).

## Done when

- [ ] The contrast check and the motion, density and radius usage tests pass.
- [ ] The change was seen in the site in light and dark, at each density, motion speed and shape it affects.
- [ ] `native-theme.ts` follows a token or radius change ([PLATFORMS.md](PLATFORMS.md#theme)).
- [ ] Visible changes are recaptured: `bun run registry:capture --force && bun run pages:capture` in `apps/web`, dev server running.
