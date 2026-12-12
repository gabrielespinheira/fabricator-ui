# Base UI as the only web foundation

12 December 2026 · Implementation record and release checklist

Fabricator UI uses Base UI for React web, including desktop webviews. The same source drives previews and copy-in installs. React Native keeps its own components. This replaces the earlier integration and beta checklists.

## Implemented

- [x] Remove the alternative primitive tree, adapter modules, agent bridge, browser tools, CSS layers, package dependencies and secondary TypeScript project. Keep the independent chat and assistant features.
- [x] Replace conditional dependencies with direct declarations. Multi Select keeps list virtualization, blocks retain Toast, and Rating renders its slider directly. The signup and sidebar blocks declare their missing dependencies.
- [x] Simplify the registry build, example maps, setup commands and development watcher. Remove the base selector in Create and component docs. Keep platform controls, existing style IDs, registry URLs and explicit Base UI CLI flags.
- [x] Remove the beta guide, agent demos, alternate previews, skill instructions and setup options. Rebuild generated indexes and both icon catalogs.
- [x] Guard init, add, apply and update against a retired project before writes. Keep the retired identifier in the CLI and a regression fixture so these projects receive migration guidance.
- [x] Compare both generated web catalogs against the previous Base UI inventory. All 128 UI entries, 4 composed components, 46 blocks and 63 installable examples remain. The only removed Base UI item was the unused Rating helper.
- [x] Check each block's local dependency closure and bundle each independently with package imports external. Verify the supported web configuration, CLI behavior and native parity.

## Existing copy-in projects

Existing Base UI projects need no configuration change. For an experimental checkout, checkpoint edited files first. Inventory installed items and custom imports. Generate matching Base UI components in a clean project with the same aliases, theme and icons. Merge the changes manually, keeping local edits. Update the registry and style together. Replace any app-specific automation, then remove unused styles and packages after checking imports. Build and exercise affected workflows. Restore the checkpoint if the migration fails.

## Release verification

- [ ] Verify desktop and phone layouts in light and dark themes. Check platform switching, old query links, direct and framed previews, Code, Copy, Manual, Create and Init. Exercise keyboard navigation and axe.
- [ ] Test clean Vite and Next installs against the rebuilt registry, including repeat adds, edited files and a workspace. Verify a production website build and check stale registry URLs on the deployment target.
- [ ] Review the registry, CLI and website together before release. If installation regresses, restore the previous matching distribution and preserve copied user files.
