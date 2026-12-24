import * as React from "react"
import { Example, ExampleWrapper } from "@/examples/native/example"

import {
  AttachmentContent,
  AttachmentDescription,
  AttachmentTitle,
} from "@/registry/native/ui/attachment"
import {
  FileUpload,
  FileUploadArea,
  FileUploadDescription,
  FileUploadDropzone,
  FileUploadField,
  type FileUploadFile,
  type FileUploadHandler,
  FileUploadItem,
  FileUploadItemDelete,
  FileUploadItemPreview,
  FileUploadList,
  FileUploadMedia,
  FileUploadPickerProvider,
  FileUploadTitle,
  FileUploadTrigger,
  formatFileSize,
  useFileUpload,
} from "@/registry/native/ui/file-upload"
import { Text } from "@/registry/native/ui/text"

const SAMPLE_FILES: FileUploadFile[] = [
  {
    uri: "file:///brand-guidelines.pdf",
    name: "brand-guidelines.pdf",
    size: 1_884_160,
    type: "application/pdf",
  },
  {
    uri: "file:///launch-plan-draft.pdf",
    name: "launch-plan-draft.pdf",
    size: 634_880,
    type: "application/pdf",
  },
  {
    uri: "file:///keynote-recording.mov",
    name: "keynote-recording.mov",
    size: 12_697_600,
    type: "video/quicktime",
  },
]

const attempts = new Map<string, number>()

// Stands in for a real upload. A file with "draft" in its name fails until
// it's retried once.
const simulateUpload: FileUploadHandler<FileUploadFile> = (
  file,
  { signal, onProgress }
) =>
  new Promise((resolve, reject) => {
    const attempt = (attempts.get(file.name) ?? 0) + 1
    attempts.set(file.name, attempt)
    const fails = file.name.includes("draft") && attempt === 1
    let progress = 0
    const timer = setInterval(() => {
      progress = Math.min(100, progress + 6 + Math.random() * 12)
      if (fails && progress > 40) {
        clearInterval(timer)
        reject(new Error("The server timed out"))
        return
      }
      onProgress(progress)
      if (progress === 100) {
        clearInterval(timer)
        resolve(undefined)
      }
    }, 200)
    signal.addEventListener("abort", () => clearInterval(timer))
  })

let picks = 0

// Stands in for the host's document picker (expo-document-picker in an app):
// one sample file, or all of them when the box takes several. Each pick gets
// its own URI, so picking again adds rather than repeats.
const pickSampleFiles = async ({ multiple }: { multiple: boolean }) => {
  picks += 1
  const files = multiple
    ? SAMPLE_FILES
    : [SAMPLE_FILES[(picks - 1) % SAMPLE_FILES.length]]
  return files.map((file) => ({ ...file, uri: `${file.uri}?pick=${picks}` }))
}

function PickedFiles() {
  const { files } = useFileUpload()
  return (
    <FileUploadList>
      {files.map((file) => (
        <FileUploadItem key={file.uri} file={file}>
          <FileUploadItemPreview />
          <AttachmentContent>
            <AttachmentTitle>{file.name}</AttachmentTitle>
            <AttachmentDescription>
              {formatFileSize(file.size)}
            </AttachmentDescription>
          </AttachmentContent>
          <FileUploadItemDelete />
        </FileUploadItem>
      ))}
    </FileUploadList>
  )
}

function FileUploadExample() {
  return (
    <FileUploadPickerProvider pickFiles={pickSampleFiles}>
      <ExampleWrapper fit>
        <Example title="Uploads in one box">
          <FileUpload
            multiple
            maxSize={10 * 1024 * 1024}
            onUpload={simulateUpload}
          >
            <FileUploadArea />
          </FileUpload>
        </Example>
        <Example title="One file">
          <FileUpload accept=".pdf" defaultValue={SAMPLE_FILES.slice(0, 1)}>
            <FileUploadArea />
          </FileUpload>
        </Example>
        <Example title="Turned away">
          <FileUpload accept="image/*" maxSize={1024 * 1024}>
            <FileUploadArea />
          </FileUpload>
        </Example>
        <Example title="Dropzone and list">
          <FileUpload multiple defaultValue={SAMPLE_FILES.slice(0, 1)}>
            <FileUploadDropzone>
              <FileUploadMedia />
              <FileUploadTitle>Choose files</FileUploadTitle>
              <FileUploadDescription>
                Documents, images and video.
              </FileUploadDescription>
              <FileUploadTrigger>
                <Text>Browse files</Text>
              </FileUploadTrigger>
            </FileUploadDropzone>
            <PickedFiles />
          </FileUpload>
        </Example>
        <Example title="Field">
          <FileUpload accept=".pdf">
            <FileUploadField placeholder="Choose a PDF" />
          </FileUpload>
        </Example>
        <Example title="Disabled">
          <FileUpload disabled defaultValue={SAMPLE_FILES.slice(0, 1)}>
            <FileUploadArea />
          </FileUpload>
        </Example>
      </ExampleWrapper>
    </FileUploadPickerProvider>
  )
}
export { FileUploadExample }
