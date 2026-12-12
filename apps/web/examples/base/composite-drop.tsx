"use client"

import * as React from "react"
import {
  CloudUploadIcon,
  FileCheckIcon,
  ArrowDownIcon,
} from "@fabricator-ui/icons"

import { Drop, Icon, Text } from "@/styles/base-fabricator/lib/composite"

export function CompositeDrop({
  allowed = "image/*",
  multiple = false,
}: { allowed?: string; multiple?: boolean } = {}) {
  return (
    <FileArea key={allowed + multiple} allowed={allowed} multiple={multiple} />
  )
}

function FileArea({
  allowed,
  multiple,
}: {
  allowed: string
  multiple: boolean
}) {
  const [error, setError] = React.useState("")
  const format = allowed === "image/*" ? "images" : "PDFs"
  return (
    <Drop
      accept={allowed}
      multiple={multiple}
      className="w-full max-w-sm"
      onFiles={() => setError("")}
      onFileReject={() => setError("Choose " + format + " only.")}
    >
      {({ active, files }) => (
        <>
          <Icon
            icon={
              active
                ? ArrowDownIcon
                : files.length
                  ? FileCheckIcon
                  : CloudUploadIcon
            }
            size={30}
          />
          <Text variant="subtitle" className="max-w-full truncate">
            {active
              ? "Release to add"
              : files.length > 1
                ? files.length + " files selected"
                : (files[0]?.name ?? "Drop " + format + " here")}
          </Text>
          <Text
            variant="caption"
            as="output"
            className={error && !active ? "text-destructive-text" : undefined}
          >
            {active ? "Files stay on this device" : error || "Click to browse"}
          </Text>
        </>
      )}
    </Drop>
  )
}
