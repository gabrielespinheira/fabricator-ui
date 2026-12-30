// Language, time and numbers, with an invoice that follows each choice.
import { FileTextIcon } from "@fabricator-ui/icons-react-native"

import {
  CURRENCIES,
  LANGUAGES,
  SAMPLE_NOW,
  TIME_ZONES,
} from "@/registry/bases/__base__/blocks/settings-01/lib/settings-data"
import {
  formatAmount,
  formatLongDate,
  formatTimeIn,
  getZoneCity,
  getZoneOptions,
  NUMBER_STYLES,
  type NumberStyle,
} from "@/registry/bases/__base__/blocks/settings-01/lib/settings-format-model"
import { type WeekStart } from "@/registry/bases/__base__/blocks/settings-01/lib/settings-model"
import {
  SettingsChoice,
  SettingsCombobox,
  SettingsSelect,
} from "@/registry/native/blocks/settings-01/components/settings-controls"
import {
  SettingsRow,
  SettingsSection,
} from "@/registry/native/blocks/settings-01/components/settings-section"
import type {
  SaveSetting,
  SaveStatus,
} from "@/registry/native/blocks/settings-01/hooks/use-workspace-settings"
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemMedia,
  ItemTitle,
} from "@/registry/native/ui/item"
import { Text } from "@/registry/native/ui/text"

const WEEK_STARTS: { value: WeekStart; label: string }[] = [
  { value: "saturday", label: "Saturday" },
  { value: "sunday", label: "Sunday" },
  { value: "monday", label: "Monday" },
]

const ZONE_OPTIONS = getZoneOptions(TIME_ZONES, SAMPLE_NOW)

/** Language, time and numbers, with an invoice that follows each choice. */
export function SettingsRegionCard({
  language,
  timeZone,
  weekStart,
  numberStyle,
  currency,
  statuses,
  onSave,
}: {
  language: string
  timeZone: string
  weekStart: WeekStart
  numberStyle: NumberStyle
  currency: string
  statuses: {
    language?: SaveStatus
    timeZone?: SaveStatus
    weekStart?: SaveStatus
    numberStyle?: SaveStatus
    currency?: SaveStatus
  }
  onSave: SaveSetting
}) {
  return (
    <SettingsSection
      title="Region"
      description="Emails, reports and exports follow it."
    >
      <SettingsRow
        title="Language"
        description="For emails, and for people who haven't chosen."
        status={statuses.language}
      >
        <SettingsSelect
          label="Language"
          value={language}
          options={LANGUAGES}
          onValueChange={(next) =>
            void onSave("language", next, { undo: "Language changed" })
          }
        />
      </SettingsRow>
      <SettingsRow
        title="Time zone"
        description={
          <>
            It&apos;s{" "}
            <Text variant="sm" tone="muted" tabular>
              {formatTimeIn(timeZone, SAMPLE_NOW)}
            </Text>{" "}
            in {getZoneCity(timeZone)}.
          </>
        }
        status={statuses.timeZone}
      >
        <SettingsCombobox
          label="Time zone"
          value={timeZone}
          options={ZONE_OPTIONS}
          emptyLabel="No city with that name."
          onValueChange={(next) =>
            void onSave("timeZone", next, {
              undo: `Time zone is ${getZoneCity(next)}`,
            })
          }
        />
      </SettingsRow>
      <SettingsRow
        title="Week starts on"
        description="In calendars and weekly reports."
        status={statuses.weekStart}
      >
        <SettingsChoice
          label="Week starts on"
          value={weekStart}
          options={WEEK_STARTS}
          onValueChange={(next) => void onSave("weekStart", next)}
        />
      </SettingsRow>
      <SettingsRow
        title="Numbers"
        description="How thousands and decimals are written."
        status={statuses.numberStyle}
      >
        <SettingsSelect
          label="Numbers"
          value={numberStyle}
          options={NUMBER_STYLES}
          onValueChange={(next) => void onSave("numberStyle", next)}
        />
      </SettingsRow>
      <SettingsRow
        title="Currency"
        description="For new invoices. Sent ones keep theirs."
        status={statuses.currency}
      >
        <SettingsSelect
          label="Currency"
          value={currency}
          options={CURRENCIES}
          onValueChange={(next) =>
            void onSave("currency", next, { undo: "Currency changed" })
          }
        />
      </SettingsRow>
      <Item variant="muted" size="sm">
        <ItemMedia variant="icon">
          <FileTextIcon />
        </ItemMedia>
        <ItemContent>
          <ItemTitle>Invoice INV-2048</ItemTitle>
          <ItemDescription>
            {formatLongDate(SAMPLE_NOW, language, timeZone)}
          </ItemDescription>
        </ItemContent>
        <ItemActions>
          <Text weight="medium" tabular>
            {formatAmount(12480.5, { currency, numberStyle })}
          </Text>
        </ItemActions>
      </Item>
    </SettingsSection>
  )
}
