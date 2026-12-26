import cliPackage from "../../../packages/cli/package.json"

const siteUrl = (
  process.env.NEXT_PUBLIC_APP_URL || "https://fabricator.sharphaw.com"
).replace(/\/$/, "")

export const siteConfig = {
  name: "Fabricator UI",
  url: siteUrl,
  // The published `fabricator-ui` CLI version, shown in the site badges.
  version: cliPackage.version,
  ogImage: `${siteUrl}/opengraph-image.png`,
  description:
    "The foundation for your design system. Open-code components for React and React Native, built on Base UI, with a design language of their own.",
  links: {
    github: "https://github.com/gabrielespinheira/fabricator-ui",
  },
  navItems: [
    {
      href: "/",
      label: "Home",
    },
    {
      href: "/features",
      label: "Features",
    },
    {
      href: "/docs",
      label: "Docs",
    },
    {
      href: "/components",
      label: "Components",
    },
    {
      href: "/composite",
      label: "Composite",
    },
    {
      href: "/blocks",
      label: "Blocks",
    },
    {
      href: "/ai",
      label: "AI",
    },
    {
      href: "/icons",
      label: "Icons",
    },
    {
      href: "/create",
      label: "Create",
    },
  ],
}

// "owner/repo" derived from siteConfig.links.github, for the GitHub API.
export const githubRepo = new URL(siteConfig.links.github).pathname.replace(
  /^\/|\/$/g,
  ""
)

export const META_THEME_COLORS = {
  light: "#ffffff",
  dark: "#09090b",
}
