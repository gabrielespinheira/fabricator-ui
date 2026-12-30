// A copy of everything, and how long deleted files are kept. The export
// runs in the screen (hooks/use-settings-export), so it carries on while
// another section is open.
import * as React from "react"
import { DownloadIcon } from "@fabricator-ui/icons-react-native"
import { View } from "react-native"

import { TRASH } from "@/registry/bases/__base__/blocks/settings-01/lib/settings-data"
import {
  describeRetention,
  getExportStep,
  getExportTimeLeft,
  getRetentionIndex,
  getRetentionLabel,
  RETENTION_STOPS,
} from "@/registry/bases/__base__/blocks/settings-01/lib/settings-model"
import {
  notifySaved,
  SettingsButton,
  SettingsProgress,
  SettingsSlider,
} from "@/registry/native/blocks/settings-01/components/settings-controls"
import {
  SettingsRow,
  SettingsSection,
  SettingsTitle,
} from "@/registry/native/blocks/settings-01/components/settings-section"
import {
  EXPORT_SECONDS,
  type SettingsExport,
} from "@/registry/native/blocks/settings-01/hooks/use-settings-export"
import type {
  SaveSetting,
  SaveStatus,
} from "@/registry/native/blocks/settings-01/hooks/use-workspace-settings"
import { Field, FieldDescription, FieldTitle } from "@/registry/native/ui/field"
import { Text } from "@/registry/native/ui/text"

/** A copy of everything, and how long deleted files are kept. */
export function SettingsDataCard({
  retentionDays,
  exporting,
  statuses,
  onSave,
}: {
  retentionDays: number
  exporting: SettingsExport
  statuses: { retentionDays?: SaveStatus }
  onSave: SaveSetting
}) {
  return (
    <SettingsSection
      title="Data"
      description="248 customers, 36 projects and 1,204 files."
    >
      <ExportRow exporting={exporting} />
      <RetentionRow
        days={retentionDays}
        status={statuses.retentionDays}
        onChange={(days) =>
          void onSave("retentionDays", days, {
            undo: `Deleted files kept ${days === Infinity ? "forever" : `for ${getRetentionLabel(days)}`}`,
          })
        }
      />
    </SettingsSection>
  )
}

function ExportRow({
  exporting: { state, start, cancel },
}: {
  exporting: SettingsExport
}) {
  if (state.kind === "running") {
    return (
      <Field>
        <View className="flex-row items-center gap-(--density-16)">
          <View className="min-w-0 flex-1 gap-(--density-2)">
            <FieldTitle>{getExportStep(state.progress)}</FieldTitle>
            <FieldDescription>
              <Text variant="sm" tone="muted" tabular>
                {getExportTimeLeft(state.progress, EXPORT_SECONDS)}
              </Text>
              . You can leave this page.
            </FieldDescription>
          </View>
          <SettingsButton variant="outline" onPress={cancel}>
            Cancel
          </SettingsButton>
        </View>
        <SettingsProgress label="Export" value={Math.round(state.progress)} />
      </Field>
    )
  }

  if (state.kind === "ready") {
    return (
      <SettingsRow
        title="Your export is ready"
        description="acme-2026-11-24.zip, 184 MB. Kept until December 1."
        isInline
      >
        <SettingsButton
          variant="outline"
          onPress={() => notifySaved("Downloading acme-2026-11-24.zip")}
        >
          <DownloadIcon />
          Download
        </SettingsButton>
      </SettingsRow>
    )
  }

  return (
    <SettingsRow
      title="Export everything"
      description="A ZIP of CSV and original files, about 184 MB."
      isInline
    >
      <SettingsButton variant="outline" onPress={start}>
        Export
      </SettingsButton>
    </SettingsRow>
  )
}

function RetentionRow({
  days,
  status,
  onChange,
}: {
  days: number
  status?: SaveStatus
  onChange: (days: number) => void
}) {
  // While the thumb moves, the numbers follow it; the setting waits for it.
  const [moving, setMoving] = React.useState<number | null>(null)
  const index = moving ?? getRetentionIndex(days)
  const shownDays = RETENTION_STOPS[index]?.days ?? days

  return (
    <Field>
      <View className="flex-row items-baseline justify-between gap-(--density-16)">
        <SettingsTitle title="Keep deleted files" status={status} />
        <Text accessibilityLiveRegion="polite" weight="medium" tabular>
          {getRetentionLabel(shownDays)}
        </Text>
      </View>
      <SettingsSlider
        label="Keep deleted files"
        value={index}
        max={RETENTION_STOPS.length - 1}
        onValueChange={setMoving}
        onValueCommit={(next) => {
          setMoving(null)
          onChange(RETENTION_STOPS[next]?.days ?? days)
        }}
      />
      <FieldDescription accessibilityLiveRegion="polite">
        {describeRetention(TRASH, shownDays, "December 1")}
      </FieldDescription>
    </Field>
  )
}
