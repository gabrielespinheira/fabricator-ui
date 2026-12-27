import { ICON_LIBRARIES, type SiteIconLibrary } from "@/lib/site-settings"

/**
 * Says that the chosen icons turn a package install into copy-in, with the way
 * back to the package.
 */
export function SourceNote({
  iconLibrary,
  onUsePackage,
}: {
  iconLibrary: SiteIconLibrary
  /** Back to the package, with its own icons. */
  onUsePackage: () => void
}) {
  const icons = ICON_LIBRARIES.find(({ value }) => value === iconLibrary)
  return (
    <>
      Components are copied in for {icons?.label}.{" "}
      <button
        type="button"
        onClick={onUsePackage}
        className="cursor-pointer rounded-sm underline underline-offset-4 outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
      >
        Use the package
      </button>
    </>
  )
}
