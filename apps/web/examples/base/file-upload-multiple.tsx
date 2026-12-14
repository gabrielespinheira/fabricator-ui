"use client"

import { ImagesIcon } from "lucide-react"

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
      progress = Math.min(100, progress + 5 + Math.random() * 15)
      onProgress(progress)
      if (progress === 100) {
        window.clearInterval(timer)
        resolve(undefined)
      }
    }, 200)
    signal.addEventListener("abort", () => window.clearInterval(timer))
  })

export function FileUploadMultiple() {
  return (
    <FileUpload
      accept="image/*"
      multiple
      maxFiles={8}
      maxSize={10 * 1024 * 1024}
      onUpload={simulateUpload}
      className="w-full max-w-md"
    >
      <FileUploadArea title="Add photos" icon={<ImagesIcon />} />
    </FileUpload>
  )
}
