import {
  FileUpload,
  FileUploadArea,
  FileUploadTrigger,
} from "@/styles/base-fabricator/ui/file-upload"

export function FileUploadDisabled() {
  return (
    <div className="flex w-full max-w-md flex-col gap-(--density-gap-24)">
      <FileUpload disabled>
        <FileUploadArea
          title="Uploads are paused"
          description="Your storage is full. Free some space to add files."
        />
      </FileUpload>
      <FileUpload disabled>
        <FileUploadTrigger>Attach files</FileUploadTrigger>
      </FileUpload>
    </div>
  )
}
