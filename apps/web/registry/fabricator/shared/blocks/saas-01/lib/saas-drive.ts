import { PEOPLE } from "@/registry/bases/__base__/blocks/saas-01/lib/saas-data"
import {
  type SaasAsset,
  type SaasAssetKind,
  type SaasFolder,
  type SaasState,
} from "@/registry/bases/__base__/blocks/saas-01/lib/saas-model"

// What each place in Assets lists, and what a file says about itself.

export type DrivePlace = "drive" | "recent" | "starred" | "trash"

export type DriveKind = SaasAssetKind | "all"

export const DRIVE_PLACES: { id: DrivePlace; label: string }[] = [
  { id: "drive", label: "My drive" },
  { id: "recent", label: "Recent" },
  { id: "starred", label: "Starred" },
  { id: "trash", label: "Trash" },
]

export const DRIVE_KINDS: { id: DriveKind; label: string; name: string }[] = [
  { id: "all", label: "All files", name: "File" },
  { id: "doc", label: "Documents", name: "Document" },
  { id: "sheet", label: "Sheets", name: "Spreadsheet" },
  { id: "image", label: "Images", name: "Image" },
  { id: "video", label: "Videos", name: "Video" },
  { id: "pdf", label: "PDFs", name: "PDF" },
]

export const DRIVE_STORAGE = [
  { label: "Video", value: 38 },
  { label: "Images", value: 17 },
  { label: "Documents", value: 7 },
]

type Drive = Pick<SaasState, "assets" | "folders">

/** The folders and files a place shows, after the search and the kind. */
export function getDriveView(
  { assets, folders }: Drive,
  {
    place,
    folderId,
    query,
    kind,
  }: {
    place: DrivePlace
    folderId: string | null
    query: string
    kind: DriveKind
  }
): { assets: SaasAsset[]; folders: SaasFolder[]; isFiltered: boolean } {
  const needle = query.trim().toLowerCase()
  const matches = (name: string) => name.toLowerCase().includes(needle)
  const isBrowsing = place === "drive"
  return {
    assets: assets.filter(
      (asset) =>
        Boolean(asset.isTrashed) === (place === "trash") &&
        (place !== "starred" || asset.isStarred) &&
        // A search looks in every folder, as people expect of a drive.
        (!isBrowsing || needle !== "" || asset.folderId === folderId) &&
        (kind === "all" || asset.kind === kind) &&
        matches(asset.name)
    ),
    folders:
      isBrowsing && kind === "all"
        ? folders.filter(
            ({ name, parentId }) =>
              matches(name) && (needle !== "" || parentId === folderId)
          )
        : [],
    isFiltered: needle !== "" || kind !== "all",
  }
}

/** Why a place shows nothing, and what to do about it. */
export function getDriveEmpty(place: DrivePlace, isFiltered: boolean) {
  if (isFiltered)
    return { title: "Nothing matches", detail: "Try another name or kind." }
  if (place === "trash")
    return {
      title: "The trash is empty",
      detail: "Files you delete wait here, so you can restore them.",
    }
  return { title: "Nothing here yet", detail: "Files you add show up here." }
}

export function getFolderFiles({ assets }: Drive, folderId: string) {
  return assets.filter(
    (asset) => asset.folderId === folderId && !asset.isTrashed
  )
}

export function describeFolder(count: number) {
  if (count === 0) return "Empty"
  return `${count} ${count === 1 ? "file" : "files"}`
}

/** Who changed a file, and when: `Maya, Tuesday`. */
export function describeChange({ owner, changed }: SaasAsset) {
  return `${PEOPLE[owner].name.split(" ")[0]}, ${changed}`
}

export function getAssetFacts(
  asset: SaasAsset,
  folders: readonly SaasFolder[]
): [label: string, value: string][] {
  return [
    [
      "Kind",
      DRIVE_KINDS.find(({ id }) => id === asset.kind)?.name ?? "Archive",
    ],
    ["Owner", PEOPLE[asset.owner].name],
    ["Changed", asset.changed],
    ["Size", asset.size ?? "Page"],
    [
      "Folder",
      folders.find(({ id }) => id === asset.folderId)?.name ?? "My drive",
    ],
  ]
}
