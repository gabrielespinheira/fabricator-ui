"use client"

import * as React from "react"
import {
  CloudUploadIcon,
  FileCheckIcon,
  ArrowDownIcon,
} from "@fabricator-ui/icons"

import {
  Button,
  Drag,
  Drop,
  Icon,
  Surface,
  Text,
} from "@/styles/base-fabricator/lib/composite"

export function CompositeDrop({
  mode = "files",
  allowed = "image/*",
  multiple = false,
}: {
  mode?: "files" | "target" | "line"
  allowed?: string
  multiple?: boolean
} = {}) {
  if (mode !== "files") return <Placement key={mode} mode={mode} />
  return (
    <FileArea key={allowed + multiple} allowed={allowed} multiple={multiple} />
  )
}

function Placement({ mode }: { mode: "target" | "line" }) {
  const [status, setStatus] = React.useState("Drag the photo onto a row")
  function place(id: string, row: string, position: string) {
    setStatus(
      id + (position === "inside" ? " in " : " " + position + " ") + row
    )
  }
  return (
    <Surface align="center" gap={3} className="w-full max-w-72">
      <Drag id="Sunset" draggingStyle={{ rotate: "-3deg", opacity: 0.8 }}>
        <Surface level={5} direction="row" gap={2} align="center" padding={2}>
          <Icon icon={FileCheckIcon} />
          <Text variant="label">Sunset</Text>
        </Surface>
      </Drag>
      <Surface gap={1} className="w-full">
        {["Cover", "Gallery"].map((row) => (
          <Drop
            key={row}
            indicator={mode}
            className="rounded-(--radius-card)"
            onDrop={(id, position) => place(id, row, position)}
          >
            {({ active, position }) => (
              <Surface
                level={active ? 4 : 2}
                className="min-h-10"
                direction="row"
                align="center"
                justify="space-between"
                padding={2}
              >
                <Text variant="label" className="ps-1">
                  {row}
                </Text>
                {active ? (
                  <Text variant="caption" className="pe-2">
                    Release {position}
                  </Text>
                ) : (
                  <Surface direction="row">
                    {(mode === "line" ? ["before", "after"] : ["inside"]).map(
                      (side) => (
                        <Button
                          key={side}
                          size="xs"
                          variant="ghost"
                          aria-label={"Place " + side + " " + row}
                          onPress={() => place("Sunset", row, side)}
                        >
                          {side === "inside"
                            ? "Add"
                            : side === "before"
                              ? "Before"
                              : "After"}
                        </Button>
                      )
                    )}
                  </Surface>
                )}
              </Surface>
            )}
          </Drop>
        ))}
      </Surface>
      <Text as="output" variant="caption">
        {status}
      </Text>
    </Surface>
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
