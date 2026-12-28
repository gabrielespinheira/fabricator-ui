"use client"

import { Avatar } from "@/styles/base-fabricator/ui/avatar"
import { Button } from "@/styles/base-fabricator/ui/button"
import {
  describeFileError,
  describeFileRules,
  FileUpload,
  type FileUploadHandler,
  FileUploadTrigger,
  useFileUpload,
  useFileUrl,
} from "@/styles/base-fabricator/ui/file-upload"

const simulateUpload: FileUploadHandler<File> = (
  _file,
  { signal, onProgress }
) =>
  new Promise((resolve) => {
    let progress = 0
    const timer = window.setInterval(() => {
      progress = Math.min(100, progress + 10 + Math.random() * 15)
      onProgress(progress)
      if (progress === 100) {
        window.clearInterval(timer)
        resolve(undefined)
      }
    }, 160)
    signal.addEventListener("abort", () => window.clearInterval(timer))
  })

// The upload's state from useFileUpload(), around an Avatar. The status line
// is always one line tall, so nothing moves as it changes.
function ProfilePhoto() {
  const { files, getUpload, removeFile, rejections, rules } = useFileUpload()
  const file = files[0]
  const url = useFileUrl(file)
  const upload = file ? getUpload(file) : null
  const rejection = rejections[0]

  const status = rejection
    ? `${rejection.file.name}: ${describeFileError(rejection.reason, rules)}`
    : upload?.status === "uploading"
      ? `Uploading · ${upload.progress ?? 0}%`
      : upload?.status === "success"
        ? "Saved to your profile"
        : describeFileRules(rules)

  return (
    <div className="flex items-center gap-(--density-gap-16)">
      <Avatar
        size="lg"
        src={url ?? undefined}
        alt="Avery Hale"
        className="size-16 transition-opacity data-[uploading]:opacity-60"
        data-uploading={upload?.status === "uploading" ? "" : undefined}
      />
      <div className="flex min-w-0 flex-col gap-(--density-gap-8)">
        <div className="flex gap-(--density-gap-8)">
          <FileUploadTrigger size="sm">
            {file ? "Change photo" : "Upload photo"}
          </FileUploadTrigger>
          {file && (
            <Button variant="ghost" size="sm" onClick={() => removeFile(file)}>
              Remove
            </Button>
          )}
        </div>
        <p
          data-invalid={rejection ? "" : undefined}
          className="truncate type-xs text-muted-foreground data-[invalid]:text-destructive-text"
        >
          {status}
        </p>
      </div>
    </div>
  )
}

export function FileUploadAvatar() {
  return (
    <FileUpload
      accept="image/png,image/jpeg"
      maxSize={2 * 1024 * 1024}
      onUpload={simulateUpload}
      className="w-full max-w-sm"
    >
      <ProfilePhoto />
    </FileUpload>
  )
}
