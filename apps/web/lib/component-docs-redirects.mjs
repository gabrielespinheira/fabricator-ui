// Component pages live at /docs/components/<name>, one per component. Older
// URLs put a base (base, radix, aria) or the platform (native) in the path;
// each reaches its page in one 308. Read by next.config.mjs, so plain
// JavaScript.

const PREFIXES = "base|radix|aria|native"

/**
 * Names that left the library or became part of another page, with where they
 * went.
 * @type {{ name: string, to: string, permanent?: boolean }[]}
 */
const ALIASES = [
  { name: "scroll-area", to: "/docs/foundations/scroll" },
  { name: "sonner", to: "/docs/components/toast" },
  { name: "direction", to: "/docs" },
  { name: "time-wheel", to: "/docs/components/time-input" },
  { name: "typography", to: "/docs/foundations/typography" },
  { name: "fabricator-root", to: "/docs/foundations/theme" },
  // Form became Field.
  { name: "form", to: "/docs/components/field" },
  // Search became Input Group's InputSearch, shown on the Input page.
  { name: "search", to: "/docs/components/input#search" },
  // Number Field became Input's number type, shown on the Input page.
  { name: "number-field", to: "/docs/components/input#number" },
  // Menubar left the library; menus are Dropdown Menus.
  { name: "menubar", to: "/docs/components/dropdown-menu" },
  // Date Input became the Date Picker component.
  { name: "date-input", to: "/docs/components/date-picker" },
  // Month Input became Date Picker's month granularity.
  { name: "month-input", to: "/docs/components/date-picker#month-and-year" },
  // Native Select isn't part of the library; Select replaces it.
  {
    name: "native-select",
    to: "/docs/components/select",
    permanent: false,
  },
  // Blueprint is documented with the loader foundation it belongs to.
  { name: "blueprint", to: "/docs/foundations/loader#blueprint" },
  // Chart isn't part of the library for now.
  { name: "chart", to: "/docs", permanent: false },
]

/**
 * App Shell once had a page per part. Each part is now a section of the page
 * for its region of the shell.
 * @type {{ part: string, to: string }[]}
 */
const APP_SHELL_PARTS = [
  { part: "panel-trigger", to: "panel#open-and-close" },
  { part: "panel-header", to: "panel#header" },
  { part: "panel-title", to: "panel#header" },
  { part: "panel-tabs", to: "panel#views" },
  { part: "panel-close", to: "panel#open-and-close" },
  { part: "panel-content", to: "panel#body" },
  { part: "panel-view", to: "panel#views" },
  { part: "breadcrumb", to: "header#breadcrumb" },
  { part: "header-actions", to: "header#actions" },
  { part: "content", to: "main#content" },
  { part: "page-title", to: "main#page-title" },
  { part: "status-bar", to: "main#status-bar" },
  { part: "icon-slot", to: "main#icons-in-your-own-parts" },
  { part: "bottom-nav-item", to: "bottom-nav#tabs" },
  { part: "bottom-nav-more", to: "bottom-nav#more" },
  { part: "bottom-bar", to: "bottom-nav#a-page-with-its-own-bar" },
]

/** @param {string} url */
function toMarkdown(url) {
  if (url === "/docs") return "/docs.md"
  return `${url.replace(/[?#].*$/, "")}.md`
}

/**
 * @returns {{ source: string, destination: string, permanent: boolean }[]}
 */
export function getComponentDocsRedirects() {
  const aliases = ALIASES.flatMap(({ name, to, permanent = true }) => [
    { source: `/docs/components/${name}`, destination: to, permanent },
    {
      source: `/docs/components/${name}.md`,
      destination: toMarkdown(to),
      permanent,
    },
    {
      source: `/docs/components/:prefix(${PREFIXES})/${name}`,
      destination: to,
      permanent,
    },
    {
      source: `/docs/components/:prefix(${PREFIXES})/${name}.md`,
      destination: toMarkdown(to),
      permanent,
    },
  ])
  const appShellParts = APP_SHELL_PARTS.flatMap(({ part, to }) => {
    const destination = `/docs/app-shell/${to}`
    return [
      { source: `/docs/app-shell/${part}`, destination, permanent: true },
      {
        source: `/docs/app-shell/${part}.md`,
        destination: toMarkdown(destination),
        permanent: true,
      },
    ]
  })
  return [
    ...appShellParts,
    // The /docs/forms guides became Field.
    {
      source: "/docs/forms/:path*",
      destination: "/docs/components/field",
      permanent: true,
    },
    {
      source: "/docs/forms",
      destination: "/docs/components/field",
      permanent: true,
    },
    ...aliases,
    {
      source: `/docs/components/:prefix(${PREFIXES})/:name([^/.]+).md`,
      destination: "/docs/components/:name.md",
      permanent: true,
    },
    {
      source: `/docs/components/:prefix(${PREFIXES})/:name([^/.]+)`,
      destination: "/docs/components/:name",
      permanent: true,
    },
  ]
}
