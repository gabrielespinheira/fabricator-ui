"use client"

import {
  FileUpload,
  type FileUploadHandler,
} from "@/styles/base-fabricator/ui/file-upload"

let uploadCount = 0

// Stands in for a real upload: progress in random steps, and every third
// file fails its first try, so Retry has something to do.
const simulateUpload: FileUploadHandler<File> = (
  file,
  { signal, onProgress }
) =>
  new Promise((resolve, reject) => {
    const fails = ++uploadCount % 3 === 2
    let progress = 0
    const timer = window.setInterval(() => {
      progress = Math.min(100, progress + 6 + Math.random() * 14)
      if (fails && progress > 55) {
        window.clearInterval(timer)
        reject(new Error("Connection lost"))
        return
      }
      onProgress(progress)
      if (progress === 100) {
        window.clearInterval(timer)
        resolve(file.name)
      }
    }, 180)
    signal.addEventListener("abort", () => window.clearInterval(timer))
  })

export function FileUploadDemo() {
  return (
    <FileUpload
      multiple
      accept="image/*,.pdf,.txt,.md"
      maxSize={5 * 1024 * 1024}
      maxFiles={5}
      onUpload={simulateUpload}
      className="w-full max-w-md"
    />
  )
}
