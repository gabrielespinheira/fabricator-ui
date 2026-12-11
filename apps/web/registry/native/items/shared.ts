export const docs = (name: string) => ({
  links: {
    docs: `https://fabricator.sharphaw.com/docs/components/${name}?platform=react-native`,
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
