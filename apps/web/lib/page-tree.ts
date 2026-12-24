import type { source } from "@/lib/source"

import { compositeRoot, compositeSections } from "./composite"

export type PageTreeNode = (typeof source.pageTree)["children"][number]
export type PageTreeFolder = Extract<PageTreeNode, { type: "folder" }>
export type PageTreePage = Extract<PageTreeNode, { type: "page" }>

// Recursively find all pages in a folder tree.
export function getAllPagesFromFolder(folder: PageTreeFolder): PageTreePage[] {
  const pages: PageTreePage[] = []

  for (const child of folder.children) {
    if (child.type === "page") {
      pages.push(child)
    } else if (child.type === "folder") {
      pages.push(...getAllPagesFromFolder(child))
    }
  }

  return pages
}

// The pages directly in a folder. Advanced references nest a folder per
// component, so that folder lists them all.
export function getPagesFromFolder(folder: PageTreeFolder): PageTreePage[] {
  if (folder.$id === "composite") {
    return getAllPagesFromFolder(folder).map((page) => {
      const section = compositeSections.find((group) =>
        page.url.startsWith(compositeRoot + "/" + group.id + "/")
      )
      return section && typeof page.name === "string"
        ? { ...page, name: `${page.name} · ${section.label}` }
        : page
    })
  }
  if (folder.$id === "advanced") {
    return getAllPagesFromFolder(folder)
  }

  return folder.children.filter(
    (child): child is PageTreePage => child.type === "page"
  )
}
