import htmlPackage from "../../../packages/html/package.json"

/** The kit's bundles on the npm CDN, at the version this site documents. */
const HTML_SCRIPTS = {
  module: "fabricator.js",
  standalone: "fabricator.standalone.js",
} as const

function getHtmlScriptUrl(script: keyof typeof HTML_SCRIPTS) {
  return `https://cdn.jsdelivr.net/npm/@fabricator-ui/html@${htmlPackage.version}/dist/${HTML_SCRIPTS[script]}`
}

// The short script URLs redirect to the CDN, so the kit's own imports
// resolve against the CDN URL. A wireframe's `<script type="module">` fetches
// with CORS, and every response it follows must allow the page's origin,
// redirects included. A next.config redirect can't carry that header (Next
// drops `headers()` on redirect responses), so the route answers itself.
function redirectToHtmlScript(script: keyof typeof HTML_SCRIPTS) {
  return new Response(null, {
    status: 307,
    headers: {
      Location: getHtmlScriptUrl(script),
      "Access-Control-Allow-Origin": "*",
    },
  })
}

export { getHtmlScriptUrl, redirectToHtmlScript }
