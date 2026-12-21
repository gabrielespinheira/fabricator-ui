"use client"

import {
  Attachment,
  type AttachmentFile,
  AttachmentGroup,
  AttachmentPreview,
} from "@/styles/base-fabricator/ui/attachment"

const files: AttachmentFile[] = [
  {
    name: "workspace.png",
    type: "image/png",
    size: 820_000,
    src: "https://images.unsplash.com/photo-1497366754035-f200968a6e72?w=2400&auto=format&fit=crop&q=80",
    thumbnail:
      "https://images.unsplash.com/photo-1497366754035-f200968a6e72?w=300&auto=format&fit=crop&q=80",
  },
  {
    name: "studio-panorama.jpg",
    type: "image/jpeg",
    size: 2_100_000,
    src: "https://images.unsplash.com/photo-1497215728101-856f4ea42174?w=2400&h=900&auto=format&fit=crop&q=80",
    thumbnail:
      "https://images.unsplash.com/photo-1497215728101-856f4ea42174?w=300&auto=format&fit=crop&q=80",
  },
  {
    name: "logo.svg",
    type: "image/svg+xml",
    size: 4_200,
    src: "https://fabricator.sharphaw.com/icon.svg",
  },
  {
    name: "sintel-trailer.mp4",
    type: "video/mp4",
    size: 4_400_000,
    src: "/media/sintel-trailer.mp4",
    thumbnail: "/media/sintel-trailer.jpg",
  },
  {
    name: "sintel-score.m4a",
    type: "audio/mp4",
    size: 820_000,
    src: "/media/sintel-trailer.m4a",
    thumbnail: "/media/sintel-trailer-cover.jpg",
  },
  {
    name: "sales-dashboard.pdf",
    type: "application/pdf",
    size: 2_400_000,
    src: "https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf",
  },
  { name: "design-tokens.zip", type: "application/zip", size: 18_300_000 },
]

export function AttachmentPreviewDemo() {
  return (
    <AttachmentPreview>
      <AttachmentGroup
        aria-label="Project files"
        className="w-full max-w-xl flex-wrap justify-center overflow-visible"
      >
        {files.map((file) => (
          <Attachment key={file.name} file={file} />
        ))}
      </AttachmentGroup>
    </AttachmentPreview>
  )
}
