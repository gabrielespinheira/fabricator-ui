// An artifact in the transcript: its name, what is in it, and its chart small
// enough to recognise. Pressing it opens the panel.
import * as React from "react"
import { View } from "react-native"

import {
  type AssistantArtifact,
  getArtifactChartData,
} from "@/registry/bases/__base__/blocks/assistant-01/lib/assistant-artifact-model"
import {
  Attachment,
  AttachmentContent,
  AttachmentDescription,
  AttachmentMedia,
  AttachmentTitle,
  AttachmentTrigger,
} from "@/registry/native/ui/attachment"

/** The chart's bars, from a shared zero line. */
function ArtifactThumbnail({ artifact }: { artifact: AssistantArtifact }) {
  const data = getArtifactChartData(artifact)
  const max = Math.max(...data.map(({ value }) => value), 0)
  const min = Math.min(...data.map(({ value }) => value), 0)
  const range = max - min || 1
  return (
    <View
      aria-hidden
      className="size-full flex-row items-stretch justify-center gap-0.5 p-(--density-8)"
    >
      {data.map(({ label, value }) => (
        <View key={label} className="relative w-1">
          <View
            className="absolute inset-x-0 min-h-0.5 rounded-[1px] bg-chart-series-1"
            style={{
              top: `${((max - Math.max(value, 0)) / range) * 100}%`,
              height: `${(Math.abs(value) / range) * 100}%`,
            }}
          />
        </View>
      ))}
    </View>
  )
}

export function AssistantArtifactCard({
  artifact,
  onOpen,
}: {
  artifact: AssistantArtifact
  onOpen: () => void
}) {
  return (
    <Attachment className="w-full max-w-80">
      <AttachmentMedia>
        <ArtifactThumbnail artifact={artifact} />
      </AttachmentMedia>
      <AttachmentContent>
        <AttachmentTitle>{artifact.title}</AttachmentTitle>
        <AttachmentDescription>
          Chart and table, {artifact.rows.length} rows
        </AttachmentDescription>
      </AttachmentContent>
      <AttachmentTrigger
        accessibilityLabel={`Open ${artifact.title}`}
        onPress={onOpen}
      />
    </Attachment>
  )
}
