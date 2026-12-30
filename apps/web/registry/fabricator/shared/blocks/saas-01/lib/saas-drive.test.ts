import { describe, expect, it } from "vitest"

import { createSaasState } from "@/registry/fabricator/shared/blocks/saas-01/lib/saas-data"
import {
  getDriveView,
  getFolderFiles,
} from "@/registry/fabricator/shared/blocks/saas-01/lib/saas-drive"
import { NORTHWIND } from "@/registry/fabricator/shared/blocks/saas-01/lib/saas-model"

const drive = createSaasState(new Date(2026, 11, 7, 9, 30))
const show = (view: Partial<Parameters<typeof getDriveView>[1]>) =>
  getDriveView(drive, {
    place: "drive",
    folderId: null,
    query: "",
    kind: "all",
    ...view,
  })

describe("getDriveView", () => {
  it("shows one folder's files while browsing", () => {
    const { assets, isFiltered } = show({ folderId: NORTHWIND.folder })
    expect(assets).toEqual(getFolderFiles(drive, NORTHWIND.folder))
    expect(assets.length).toBeGreaterThan(0)
    expect(isFiltered).toBe(false)
  })

  it("searches every folder", () => {
    const { assets } = show({ query: " RENEWAL-2027 " })
    expect(assets.map(({ id }) => id)).toEqual([NORTHWIND.asset])
  })

  it("leaves folders out once a kind is chosen", () => {
    const { assets, folders } = show({ kind: "image" })
    expect(folders).toEqual([])
    expect(assets.every(({ kind }) => kind === "image")).toBe(true)
  })

  it("keeps deleted files in the trash alone", () => {
    const [first] = drive.assets
    if (!first) throw new Error("The sample has no files")
    const assets = drive.assets.map((asset) =>
      asset === first
        ? { ...asset, isTrashed: true, isStarred: true, folderId: null }
        : { ...asset, isTrashed: false }
    )
    const view = { folderId: null, query: "", kind: "all" } as const
    const list = (place: "drive" | "recent" | "starred" | "trash") =>
      getDriveView({ ...drive, assets }, { ...view, place }).assets.map(
        ({ id }) => id
      )
    expect(list("trash")).toEqual([first.id])
    for (const place of ["drive", "recent", "starred"] as const)
      expect(list(place)).not.toContain(first.id)
  })
})
