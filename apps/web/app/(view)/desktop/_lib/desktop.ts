// The desktop example (/desktop): which shell hosts the page, and the window
// the App Shell lays out around. The explorer's navigation is in
// lib/component-explorer, shared with the React Native example. The Electron
// and Tauri shells live in demos/electron and demos/tauri/desktop.

import type { AppShellWindow } from "@/styles/base-fabricator/ui/app-shell"

export {
  getAppearanceSetter,
  getDesktopWindow,
  getPlatform,
  getTrafficLightsSetter,
  isFullscreenWindow,
  readDesktopRuntime,
  type DesktopHost,
  type DesktopPlatform,
  type DesktopRuntime,
} from "@/registry/fabricator/shared/lib/desktop-window"

/** The agent runtime a desktop shell runs for the Agents tab. */
export type DesktopAgentRuntime = { url: string; workspace: string }

/**
 * Asks the Electron demo's preload where its main process runs the agent
 * runtime. Tauri, a browser, or a runtime that didn't start: undefined.
 */
export async function getDesktopAgentRuntime(
  host: object
): Promise<DesktopAgentRuntime | undefined> {
  const bridge: unknown = Reflect.get(host, "fabricatorDesktop")
  if (typeof bridge !== "object" || bridge === null) return undefined
  const ask: unknown = Reflect.get(bridge, "getAgentRuntime")
  if (typeof ask !== "function") return undefined
  const runtime: unknown = await Reflect.apply(ask, bridge, [])
  if (typeof runtime !== "object" || runtime === null) return undefined
  const url: unknown = Reflect.get(runtime, "url")
  const workspace: unknown = Reflect.get(runtime, "workspace")
  return typeof url === "string" && typeof workspace === "string"
    ? { url, workspace }
    : undefined
}

/** The window with its glass, or with an opaque frame over it. */
export function withGlass(
  shellWindow: AppShellWindow | undefined,
  hasGlass: boolean
): AppShellWindow | undefined {
  if (!shellWindow) return undefined
  return {
    ...shellWindow,
    isTranslucent: Boolean(shellWindow.isTranslucent) && hasGlass,
  }
}
