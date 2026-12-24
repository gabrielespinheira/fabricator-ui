"use client"

import { Button } from "@/styles/base-fabricator/ui/button"
import {
  FileUpload,
  FileUploadArea,
  type FileUploadError,
  type FileUploadHandler,
  useFileUpload,
} from "@/styles/base-fabricator/ui/file-upload"

// Stands in for a real upload. A file with "draft" in its name fails until
// it's retried once.
const attempts = new Map<string, number>()

const simulateUpload: FileUploadHandler<File> = (
  file,
  { signal, onProgress }
) =>
  new Promise((resolve, reject) => {
    const attempt = (attempts.get(file.name) ?? 0) + 1
    attempts.set(file.name, attempt)
    const fails = file.name.includes("draft") && attempt === 1
    let progress = 0
    const timer = window.setInterval(() => {
      progress = Math.min(100, progress + 4 + Math.random() * 10)
      if (fails && progress > 40) {
        window.clearInterval(timer)
        reject(new Error("The server timed out"))
        return
      }
      onProgress(progress)
      if (progress === 100) {
        window.clearInterval(timer)
        resolve({ url: `https://files.example.com/${file.name}` })
      }
    }, 200)
    signal.addEventListener("abort", () => window.clearInterval(timer))
  })

function sampleFile(name: string, type: string, kilobytes: number) {
  return new File([new Uint8Array(kilobytes * 1024)], name, { type })
}

function AddSampleFiles() {
  const { addFiles, isDisabled } = useFileUpload()
  return (
    <Button
      variant="outline"
      size="sm"
      disabled={isDisabled}
      className="self-start"
      onClick={() =>
        addFiles([
          sampleFile("brand-guidelines.pdf", "application/pdf", 1840),
          sampleFile("launch-plan-draft.pdf", "application/pdf", 620),
          sampleFile("pricing.csv", "text/csv", 48),
          sampleFile("keynote-recording.mov", "video/quicktime", 12_400),
        ])
      }
    >
      Add sample files
    </Button>
  )
}

export function FileUploadProgress() {
  return (
    <FileUpload
      multiple
      maxSize={10 * 1024 * 1024}
      onUpload={simulateUpload}
      onUploadComplete={(file, result) =>
        console.info("Stored", file.name, result)
      }
      onError={(error: FileUploadError) =>
        console.warn(`${error.file.name}: ${error.reason}`, error.message)
      }
      className="w-full max-w-md"
    >
      <AddSampleFiles />
      <FileUploadArea />
    </FileUpload>
  )
}
