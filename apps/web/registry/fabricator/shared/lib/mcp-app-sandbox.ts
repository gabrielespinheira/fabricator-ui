// The sandbox proxy page MCP Apps' spec requires of web hosts: a page on its
// own origin that loads the app's HTML in an inner frame, under the CSP its
// resource declares, and passes messages both ways. Serve it from a second
// origin (a route on another host name) and give its URL to McpApp's
// `sandbox`. Without one, McpApp runs the same page in an opaque origin.

/**
 * The proxy's script. Plain ES5 so it runs as written, and self-contained:
 * `buildCsp` mirrors getMcpAppCsp (a test keeps them equal).
 */
const SANDBOX_SCRIPT = String.raw`
var ORIGIN = /^(https|wss|http|ws):\/\/(\*\.)?[a-z0-9-]+(\.[a-z0-9-]+)*(:\d{1,5})?$/i;
function origins(list) {
  return (list || []).filter(function (origin) {
    return typeof origin === "string" && ORIGIN.test(origin);
  });
}
function buildCsp(csp) {
  csp = csp || {};
  var resources = origins(csp.resourceDomains);
  var connect = origins(csp.connectDomains);
  var frames = origins(csp.frameDomains);
  var bases = origins(csp.baseUriDomains);
  var withResources = function (base) {
    return [base].concat(resources).join(" ");
  };
  return [
    "default-src 'none'",
    "script-src " + withResources("'self' 'unsafe-inline'"),
    "style-src " + withResources("'self' 'unsafe-inline'"),
    "img-src " + withResources("'self' data:"),
    "font-src " + withResources("'self' data:"),
    "media-src " + withResources("'self' data:"),
    "connect-src " + (connect.length ? connect.join(" ") : "'none'"),
    "frame-src " + (frames.length ? frames.join(" ") : "'none'"),
    "base-uri " + (bases.length ? bases.join(" ") : "'self'"),
    "object-src 'none'"
  ].join("; ");
}
var FEATURES = { camera: "camera", microphone: "microphone", geolocation: "geolocation", clipboardWrite: "clipboard-write" };
function allowOf(permissions) {
  if (!permissions) return "";
  return Object.keys(FEATURES).filter(function (key) {
    return permissions[key];
  }).map(function (key) {
    return FEATURES[key];
  }).join("; ");
}
function withCsp(html, csp) {
  var meta = '<meta http-equiv="Content-Security-Policy" content="' + csp.replace(/"/g, "&quot;") + '">';
  var doctype = /^\s*<!doctype[^>]*>/i.exec(html);
  return doctype ? doctype[0] + meta + html.slice(doctype[0].length) : meta + html;
}
`

const SANDBOX_RUNTIME = String.raw`
(function () {
  var host = HOST_ORIGIN || new URLSearchParams(location.search).get("host");
  if (!host) throw new Error("The MCP Apps sandbox needs the host's origin (?host=).");
  var frame = null;
  var isReserved = function (method) {
    return typeof method === "string" && method.indexOf("ui/notifications/sandbox-") === 0;
  };
  window.addEventListener("message", function (event) {
    var data = event.data;
    if (!data || data.jsonrpc !== "2.0") return;
    if (event.source === window.parent) {
      if (host !== "*" && event.origin !== host) return;
      if (data.method === "ui/notifications/sandbox-resource-ready") {
        if (frame) return;
        var params = data.params || {};
        if (typeof params.html !== "string") return;
        frame = document.createElement("iframe");
        frame.setAttribute("sandbox", params.sandbox || DEFAULT_SANDBOX);
        var allow = allowOf(params.permissions);
        if (allow) frame.setAttribute("allow", allow);
        frame.setAttribute("title", params.title || "App");
        frame.srcdoc = withCsp(params.html, buildCsp(params.csp));
        document.body.appendChild(frame);
        return;
      }
      if (isReserved(data.method)) return;
      // The proxy takes the theme it passes on, so the frames' colour
      // schemes match and no opaque backdrop shows behind the page.
      var context = data.method === "ui/notifications/host-context-changed"
        ? data.params
        : data.result && data.result.hostContext;
      if (context && (context.theme === "light" || context.theme === "dark")) {
        document.documentElement.style.colorScheme = context.theme;
      }
      if (frame && frame.contentWindow) frame.contentWindow.postMessage(data, "*");
    } else if (frame && event.source === frame.contentWindow) {
      if (isReserved(data.method)) return;
      window.parent.postMessage(data, host);
    }
  });
  window.parent.postMessage({ jsonrpc: "2.0", method: "ui/notifications/sandbox-proxy-ready", params: {} }, host);
})();
`

type McpAppSandboxPageOptions = {
  /**
   * The host's origin, when the page is built for one host (the opaque
   * fallback). Otherwise the page reads it from `?host=` in its URL.
   */
  hostOrigin?: string
  /** The inner frame's `sandbox`, unless the host sends one. */
  innerSandbox?: string
}

/** The proxy page as HTML, for a route on the sandbox's origin to serve. */
function getMcpAppSandboxPage(options: McpAppSandboxPageOptions = {}) {
  const constants = [
    `var HOST_ORIGIN = ${JSON.stringify(options.hostOrigin ?? "")};`,
    `var DEFAULT_SANDBOX = ${JSON.stringify(
      options.innerSandbox ?? "allow-scripts allow-same-origin allow-forms"
    )};`,
  ].join("\n")
  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<style>html,body{margin:0;height:100%;overflow:hidden;background:transparent}iframe{display:block;width:100%;height:100%;border:0}</style>
</head>
<body>
<script>
${constants}
${SANDBOX_SCRIPT.replace(/<\/script/gi, "<\\/script")}
${SANDBOX_RUNTIME}
</script>
</body>
</html>`
}

export { getMcpAppSandboxPage, SANDBOX_SCRIPT, type McpAppSandboxPageOptions }
