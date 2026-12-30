import * as React from "react"
import { FileTypeIcon } from "@fabricator-ui/icons-react-native/files"
import { useResolveClassNames } from "uniwind"

import { formatFileSize } from "@/registry/bases/__base__/blocks/mail-01/lib/mail-model"
import { type MailFile } from "@/registry/native/blocks/mail-01/lib/mail-sample-files"
import {
  AttachmentActions,
  AttachmentContent,
  AttachmentDescription,
  AttachmentMedia,
  AttachmentTitle,
} from "@/registry/native/ui/attachment"
import {
  FileUploadItem,
  FileUploadItemDelete,
  FileUploadList,
} from "@/registry/native/ui/file-upload"

/**
 * The files going out with a message, each with a way to take it off. Inside
 * FileUpload, whose value they are.
 */
export function MailFileList({ files }: { files: readonly MailFile[] }) {
  // The website's `size-5`: no density token goes past 18.
  const { width } = useResolveClassNames("size-5")
  const iconSize = typeof width === "number" ? width : undefined
  return (
    <FileUploadList
      accessibilityLabel="Attachments"
      className="w-full flex-row flex-wrap gap-(--density-8)"
    >
      {files.map((file) => (
        <FileUploadItem
          key={file.uri}
          file={file}
          size="sm"
          className="max-w-64"
        >
          <AttachmentMedia>
            <FileTypeIcon name={file.name} size={iconSize} />
          </AttachmentMedia>
          <AttachmentContent className="min-w-0 shrink grow-0">
            <AttachmentTitle numberOfLines={1}>{file.name}</AttachmentTitle>
            <AttachmentDescription>
              {formatFileSize(file.size)}
            </AttachmentDescription>
          </AttachmentContent>
          <AttachmentActions>
            <FileUploadItemDelete />
          </AttachmentActions>
        </FileUploadItem>
      ))}
    </FileUploadList>
  )
}
