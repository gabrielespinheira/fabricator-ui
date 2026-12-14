"use client"

import { ImageIcon } from "lucide-react"

import {
  FileUpload,
  FileUploadArea,
  type FileUploadHandler,
} from "@/styles/base-fabricator/ui/file-upload"

const simulateUpload: FileUploadHandler<File> = (
  _file,
  { signal, onProgress }
) =>
  new Promise((resolve) => {
    let progress = 0
    const timer = window.setInterval(() => {
      progress = Math.min(100, progress + 8 + Math.random() * 12)
      onProgress(progress)
      if (progress === 100) {
        window.clearInterval(timer)
        resolve(undefined)
      }
    }, 160)
    signal.addEventListener("abort", () => window.clearInterval(timer))
  })

export function FileUploadImage() {
  return (
    <FileUpload
      accept="image/png,image/jpeg,image/webp"
      maxSize={5 * 1024 * 1024}
      onUpload={simulateUpload}
      className="w-full max-w-sm"
    >
      <FileUploadArea
        title="Cover image"
        icon={<ImageIcon />}
        className="aspect-video h-auto"
      />
    </FileUpload>
  )
}
