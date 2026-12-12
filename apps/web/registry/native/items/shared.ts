export const nativeGuidePaths: ReadonlyMap<string, string> = new Map([
  ["direction", "/docs#direction"],
  ["fabricator-root", "/docs/installation/react-native#wrap-your-app"],
  ["text", "/docs/foundations/typography#react-native-text"],
  ["typography", "/docs/foundations/typography"],
  [
    "sonner",
    "/docs/components/toast?platform=react-native#react-native-sonner",
  ],
  [
    "time-wheel",
    "/docs/components/time-input?platform=react-native#react-native-time-wheel",
  ],
])

export const docs = (name: string) => ({
  links: {
    docs: `https://fabricator.sharphaw.com${nativeGuidePaths.get(name) ?? `/docs/components/${name}?platform=react-native`}`,
  },
})

/** Every overlay brings these with the component. */
export const OVERLAY_REGISTRY_DEPENDENCIES = [
  "@fabricator/button",
  "@fabricator/density",
  "@fabricator/motion",
  "@fabricator/render",
  "@fabricator/text",
]
