import * as React from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"

import {
  FileUpload,
  FileUploadArea,
  FileUploadItem,
  FileUploadList,
} from "@/registry/fabricator/shared/ui/file-upload"

// The site's icon placeholder reads the icon library from the URL.
vi.mock("@/app/(create)/components/icon-placeholder", () => ({
  IconPlaceholder: () => <svg />,
}))

function createFile(name: string, type: string, size = 10) {
  return new File([new Uint8Array(size)], name, { type })
}

const brief = createFile("brief.pdf", "application/pdf", 2048)
const notes = createFile("notes.md", "", 512)

function render(element: React.ReactElement) {
  return renderToStaticMarkup(element)
}

describe("FileUploadArea", () => {
  it("is what FileUpload renders without children", () => {
    const html = render(<FileUpload />)
    expect(html).toMatch(/data-slot="file-upload-area"[^>]*data-view="empty"/)
    expect(html).toContain('data-slot="file-upload-area-browse"')
    expect(html).toContain("Choose a file or drop it here")
  })

  it("writes its hint from the checks", () => {
    const html = render(
      <FileUpload
        multiple
        accept="image/*,.pdf"
        maxSize={5 * 1024 * 1024}
        maxFiles={3}
      />
    )
    expect(html).toContain("Choose files or drop them here")
    expect(html.replace(/<[^>]+>/g, "")).toContain(
      "Images or PDF · Up to 5 MB each · 3 files at most"
    )
    // Each rule stays whole, so a line wraps between rules.
    expect(html).toContain(
      '<span class="whitespace-nowrap">· Up to 5 MB each</span>'
    )
  })

  it("names its button by the title and describes it by the hint", () => {
    const html = render(
      <FileUpload>
        <FileUploadArea title="Cover image" description="PNG or JPG" />
      </FileUpload>
    )
    const button = html.match(
      /<button[^>]*data-slot="file-upload-area-browse"[^>]*>/
    )?.[0]
    const labelledBy = button?.match(/aria-labelledby="([^"]+)"/)?.[1]
    const describedBy = button?.match(/aria-describedby="([^"]+)"/)?.[1]
    expect(html).toContain(`id="${labelledBy}"`)
    expect(html).toMatch(new RegExp(`id="${labelledBy}"[^>]*>Cover image<`))
    expect(html).toMatch(new RegExp(`id="${describedBy}"[^>]*>PNG or JPG<`))
  })

  it("lists several files inside the box, with a summary and Add files", () => {
    const html = render(<FileUpload multiple defaultValue={[brief, notes]} />)
    expect(html).toMatch(/data-slot="file-upload-area"[^>]*data-view="list"/)
    expect(html).not.toContain('data-slot="file-upload-area-browse"')
    expect(html).toContain(">2 files<")
    expect(html.match(/data-slot="file-upload-area-item"/g)).toHaveLength(2)
    expect(html).toContain("Add files")
    expect(html).toContain('aria-label="Remove brief.pdf"')
    expect(html).toContain(">2 KB<")
  })

  it("drops Add files once maxFiles is reached", () => {
    const html = render(
      <FileUpload multiple maxFiles={2} defaultValue={[brief, notes]} />
    )
    expect(html).not.toContain('data-slot="file-upload-area-add"')
    expect(html).toContain('data-slot="file-upload-area-header"')
  })

  it("shows one file centred with Replace and Remove", () => {
    const html = render(<FileUpload defaultValue={[brief]} />)
    expect(html).toMatch(/data-slot="file-upload-area"[^>]*data-view="single"/)
    expect(html).toMatch(
      /data-slot="file-upload-area-single"[^>]*data-status="idle"[^>]*data-preview="file"/
    )
    expect(html).toContain(">Replace<")
    // One button holds the room of both its words, so an upload that starts
    // or ends never resizes it. Only the word for the moment shows.
    const remove = html.match(
      /aria-label="Remove brief.pdf"[^>]*>(.*?)<\/button>/
    )?.[1]
    expect(remove).toMatch(/<span class="invisible">Cancel<\/span>/)
    expect(remove).toMatch(/<span>Remove<\/span>/)
  })

  it("keeps the box and its buttons disabled with the root", () => {
    const html = render(<FileUpload disabled />)
    expect(html).toMatch(/data-slot="file-upload-area"[^>]*data-disabled=""/)
    expect(html).toMatch(
      /<button[^>]*disabled=""[^>]*data-slot="file-upload-area-browse"/
    )
  })

  it("turns invalid on request", () => {
    expect(
      render(
        <FileUpload>
          <FileUploadArea aria-invalid />
        </FileUpload>
      )
    ).toMatch(/data-slot="file-upload-area"[^>]*data-invalid=""/)
  })

  it("holds the drop message, hidden from screen readers", () => {
    expect(render(<FileUpload multiple />)).toMatch(
      /aria-hidden="true" data-slot="file-upload-area-drop"[^>]*>.*Drop to add/
    )
  })
})

describe("FileUpload", () => {
  it("has a polite status region for announcements", () => {
    expect(render(<FileUpload />)).toMatch(
      /role="status" aria-live="polite" data-slot="file-upload-status"/
    )
  })

  it("keeps composed parts working, with rows following the upload state", () => {
    const html = render(
      <FileUpload multiple defaultValue={[brief]}>
        <FileUploadList>
          <FileUploadItem file={brief} />
        </FileUploadList>
      </FileUpload>
    )
    expect(html).not.toContain('data-slot="file-upload-area"')
    expect(html).toMatch(
      /data-slot="file-upload-item"[^>]*data-status="idle"|data-status="idle"[^>]*data-slot="file-upload-item"/
    )
    expect(html).toContain('data-state="done"')
  })

  it("lets a row's state be set by hand", () => {
    const html = render(
      <FileUpload defaultValue={[brief]}>
        <FileUploadItem file={brief} state="uploading" />
      </FileUpload>
    )
    expect(html).toContain('data-state="uploading"')
  })
})
