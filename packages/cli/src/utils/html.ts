import { isUrl } from "./urls"

export const HTML_URL_ENV = "FABRICATOR_HTML_URL"

/**
 * Where `@fabricator-ui/html` is served: the npm CDN at the CLI's own version, or
 * `FABRICATOR_HTML_URL` (a local `packages/html/dist` while developing it).
 */
export function getHtmlBaseUrl(
  version: string,
  env: NodeJS.ProcessEnv = process.env
): string {
  const raw = env[HTML_URL_ENV]?.trim()
  if (!raw)
    return `https://cdn.jsdelivr.net/npm/@fabricator-ui/html@${version}/dist`
  if (!isUrl(raw))
    throw new Error(
      `Invalid ${HTML_URL_ENV}: "${raw}". Expected an http(s) URL to a built packages/html/dist.`
    )
  return raw.replace(/\/+$/, "")
}

export type StarterOptions = {
  scriptUrl: string
  title: string
  /** A registry block to start from instead of the sample screen. */
  block?: string
}

const SAMPLE_SCREEN = `    <fab-sidebar-provider>
      <fab-sidebar>
        <fab-sidebar-header class="px-4 py-3 font-medium">Acme</fab-sidebar-header>
        <fab-sidebar-content>
          <fab-sidebar-group>
            <fab-sidebar-menu>
              <fab-sidebar-menu-item>
                <fab-sidebar-menu-button is-active>
                  <fab-icon name="house"></fab-icon>
                  Home
                </fab-sidebar-menu-button>
              </fab-sidebar-menu-item>
              <fab-sidebar-menu-item>
                <fab-sidebar-menu-button>
                  <fab-icon name="users"></fab-icon>
                  Members
                </fab-sidebar-menu-button>
              </fab-sidebar-menu-item>
            </fab-sidebar-menu>
          </fab-sidebar-group>
        </fab-sidebar-content>
      </fab-sidebar>
      <main class="flex flex-1 flex-col gap-6 p-6">
        <header class="flex items-center justify-between gap-4">
          <h1 class="text-xl font-semibold">Home</h1>
          <fab-button wf-open="create">
            <fab-icon name="plus"></fab-icon>
            New project
          </fab-button>
        </header>
        <wf-placeholder label="Activity chart" class="h-64"></wf-placeholder>
        <wf-note>Replace this sample with your screen. Add ?frames=390,1280 to the URL to see phone and desktop side by side.</wf-note>
      </main>
    </fab-sidebar-provider>

    <fab-dialog id="create">
      <fab-dialog-content>
        <fab-dialog-header>
          <fab-dialog-title>New project</fab-dialog-title>
          <fab-dialog-description>Name it; you can change this later.</fab-dialog-description>
        </fab-dialog-header>
        <fab-input placeholder="Project name" aria-label="Project name"></fab-input>
        <fab-dialog-footer>
          <fab-button variant="outline" wf-close="create">Cancel</fab-button>
          <fab-button wf-close="create" wf-toast="Project created">Create</fab-button>
        </fab-dialog-footer>
      </fab-dialog-content>
    </fab-dialog>`

/** A wireframe page that loads Fabricator UI, and says so when it can't. */
export function renderStarterPage({ scriptUrl, title, block }: StarterOptions) {
  const body = block
    ? `    <fab-block name="${block}"></fab-block>`
    : SAMPLE_SCREEN
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${escapeText(title)}</title>
    <style>
      :not(:defined) { visibility: hidden }
      html[data-fab-failed] :not(:defined) { visibility: visible }
    </style>
    <script type="module" src="${scriptUrl}"></script>
    <script>
      // Shows the page and a message when the components can't load (offline, blocked CDN).
      setTimeout(function () {
        if (window.fabricator) return
        document.documentElement.setAttribute("data-fab-failed", "")
        var message = document.createElement("p")
        message.setAttribute("role", "alert")
        message.style.cssText = "margin:12px;padding:8px 12px;border:1px solid #d33;border-radius:6px;font:14px system-ui"
        message.textContent = "Fabricator UI didn't load. Check your connection and the script URL in this file."
        document.body.prepend(message)
      }, 8000)
    </script>
  </head>
  <body>
${body}
  </body>
</html>
`
}

function escapeText(text: string) {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
}

/** Registry item names: lowercase words joined by hyphens. */
export function isItemName(value: string) {
  return /^[a-z0-9]+(-[a-z0-9]+)*$/.test(value)
}
