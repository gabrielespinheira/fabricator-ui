// Component pages live at /docs/components/<name>, one per component, with
// React Native as ?platform=react-native on the same page. Older URLs put a
// base (base, radix, aria) or the platform (native) in the path; each reaches
// its page in one 308. Read by next.config.mjs, so plain JavaScript.

const WEB_PREFIXES = "base|radix|aria"
const REACT_NATIVE = "?platform=react-native"

/**
 * Names that left the library or became part of another page, with where they
 * went. `native` sends the React Native URL elsewhere when it differs.
 * @type {{ name: string, to: string, native?: string, permanent?: boolean, prefixes?: string }[]}
 */
const ALIASES = [
  { name: "sonner", to: "/docs/components/toast" },
  { name: "direction", to: "/docs" },
  { name: "time-wheel", to: "/docs/components/time-input" },
  { name: "text", to: "/docs/foundations/typography" },
  { name: "typography", to: "/docs/foundations/typography" },
  { name: "fabricator-root", to: "/docs/installation/react-native" },
  // Form became Field.
  { name: "form", to: "/docs/components/field" },
  // Search became Input Group's InputSearch, shown on the Input page.
  {
    name: "search",
    to: "/docs/components/input#search",
    native: `/docs/components/input${REACT_NATIVE}`,
  },
  // Menubar left the library; menus are Dropdown Menus.
  { name: "menubar", to: "/docs/components/dropdown-menu" },
  // Date Input became the Date Picker component.
  { name: "date-input", to: "/docs/components/date-picker" },
  // Month Input became Date Picker's month granularity.
  {
    name: "month-input",
    to: "/docs/components/date-picker#month-and-year",
    native: `/docs/components/date-picker${REACT_NATIVE}`,
  },
  // Native Select isn't part of the library; Select replaces it.
  {
    name: "native-select",
    to: "/docs/components/select",
    permanent: false,
  },
  // Chart isn't part of the library for now.
  { name: "chart", to: "/docs", permanent: false },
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
  const aliases = ALIASES.flatMap(({ name, to, native, permanent = true }) => {
    const nativeTo =
      native ??
      (to.startsWith("/docs/components/") ? `${to}${REACT_NATIVE}` : to)
    return [
      { source: `/docs/components/${name}`, destination: to, permanent },
      {
        source: `/docs/components/${name}.md`,
        destination: toMarkdown(to),
        permanent,
      },
      {
        source: `/docs/components/:prefix(${WEB_PREFIXES})/${name}`,
        destination: to,
        permanent,
      },
      {
        source: `/docs/components/:prefix(${WEB_PREFIXES})/${name}.md`,
        destination: toMarkdown(to),
        permanent,
      },
      {
        source: `/docs/components/native/${name}`,
        destination: nativeTo,
        permanent,
      },
      {
        source: `/docs/components/native/${name}.md`,
        destination: toMarkdown(nativeTo),
        permanent,
      },
    ]
  })
  return [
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
      source: "/docs/components/native/:name([^/.]+).md",
      destination: "/docs/components/:name.md",
      permanent: true,
    },
    {
      source: "/docs/components/native/:name([^/.]+)",
      destination: `/docs/components/:name${REACT_NATIVE}`,
      permanent: true,
    },
    {
      source: `/docs/components/:prefix(${WEB_PREFIXES})/:name([^/.]+).md`,
      destination: "/docs/components/:name.md",
      permanent: true,
    },
    {
      source: `/docs/components/:prefix(${WEB_PREFIXES})/:name([^/.]+)`,
      destination: "/docs/components/:name",
      permanent: true,
    },
  ]
}
