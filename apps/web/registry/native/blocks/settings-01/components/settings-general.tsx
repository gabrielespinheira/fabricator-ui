// The General settings page. The website shows every section as a card on
// one long page; here each section is a page of its own. A phone opens on
// the index of sections and opens one over it; a tablet and a desktop list
// the sections in the sidebar and show the open one beside it, under the
// page's title. The screen owns the settings and every draft, so moving
// between sections, the layouts and the theme keeps them.
import * as React from "react"
import {
  BellIcon,
  Building2Icon,
  ChevronRightIcon,
  DatabaseIcon,
  GlobeIcon,
  PaletteIcon,
  ShieldIcon,
  TriangleAlertIcon,
} from "@fabricator-ui/icons-react-native"
import { Pressable, View } from "react-native"

import { LAST_CHANGE } from "@/registry/bases/__base__/blocks/settings-01/lib/settings-data"
import { isTextDirty } from "@/registry/bases/__base__/blocks/settings-01/lib/settings-model"
import { SettingsAccessCard } from "@/registry/native/blocks/settings-01/components/settings-access-card"
import { SettingsButton } from "@/registry/native/blocks/settings-01/components/settings-controls"
import { SettingsDangerCard } from "@/registry/native/blocks/settings-01/components/settings-danger-card"
import { SettingsDataCard } from "@/registry/native/blocks/settings-01/components/settings-data-card"
import { SettingsLookCard } from "@/registry/native/blocks/settings-01/components/settings-look-card"
import { SettingsNotificationsCard } from "@/registry/native/blocks/settings-01/components/settings-notifications-card"
import { SettingsRegionCard } from "@/registry/native/blocks/settings-01/components/settings-region-card"
import { SettingsPageContext } from "@/registry/native/blocks/settings-01/components/settings-section"
import {
  SettingsWorkspaceCard,
  type WorkspaceDrafts,
} from "@/registry/native/blocks/settings-01/components/settings-workspace-card"
import type { SettingsExport } from "@/registry/native/blocks/settings-01/hooks/use-settings-export"
import type { useWorkspaceSettings } from "@/registry/native/blocks/settings-01/hooks/use-workspace-settings"
import {
  Alert,
  AlertAction,
  AlertDescription,
  AlertTitle,
} from "@/registry/native/ui/alert"
import { AppShellPageTitle } from "@/registry/native/ui/app-shell"
import { Card, CardContent } from "@/registry/native/ui/card"
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemMedia,
  ItemTitle,
} from "@/registry/native/ui/item"
import { Text } from "@/registry/native/ui/text"

export const SETTINGS_SECTIONS = [
  {
    id: "workspace",
    label: "Workspace",
    description: "How members and customers recognize you.",
    icon: Building2Icon,
  },
  {
    id: "look",
    label: "Look",
    description: "Sign-in, invitations and the portal your customers see.",
    icon: PaletteIcon,
  },
  {
    id: "region",
    label: "Region",
    description: "Emails, reports and exports follow it.",
    icon: GlobeIcon,
  },
  {
    id: "access",
    label: "Access",
    description: "Who can join, and how they sign in.",
    icon: ShieldIcon,
  },
  {
    id: "notifications",
    label: "Notifications",
    description: "Emails the workspace sends. People can mute their own.",
    icon: BellIcon,
  },
  {
    id: "data",
    label: "Data",
    description: "248 customers, 36 projects and 1,204 files.",
    icon: DatabaseIcon,
  },
  {
    id: "danger",
    label: "Danger zone",
    description: "Only owners see this.",
    icon: TriangleAlertIcon,
  },
] as const

export type SettingsSectionId = (typeof SETTINGS_SECTIONS)[number]["id"]

export function getSection(id: SettingsSectionId) {
  return SETTINGS_SECTIONS.find((section) => section.id === id)
}

export type SettingsDrafts = WorkspaceDrafts & { domain: string }

export type SettingsGeneralProps = {
  workspace: ReturnType<typeof useWorkspaceSettings>
  /** The brand color, or the one being tried before it saves. */
  color: string
  onColorPreview: (color: string | null) => void
  /** The open section; null shows a phone's index. */
  section: SettingsSectionId | null
  onOpenSection: (section: SettingsSectionId) => void
  /** A phone shows the section as a page of its own. */
  isPhone: boolean
  drafts: SettingsDrafts
  onDraftsChange: (drafts: Partial<SettingsDrafts>) => void
  exporting: SettingsExport
  nextOwner: string | null
  onNextOwnerChange: (owner: string | null) => void
  isDeleting: boolean
  onDeletingChange: (isDeleting: boolean) => void
}

export function SettingsGeneral(props: SettingsGeneralProps) {
  const {
    workspace: { settings, hasSaved },
    section,
    isPhone,
    drafts,
    isDeleting,
    onDeletingChange,
  } = props
  const lead = hasSaved ? "Last changed by you just now." : LAST_CHANGE
  const deleting = isDeleting ? (
    <Alert variant="error">
      <TriangleAlertIcon />
      <AlertTitle>{settings.name} is being deleted</AlertTitle>
      <AlertDescription>
        Nobody else can sign in. Everything is erased on December 24.
      </AlertDescription>
      <AlertAction>
        <SettingsButton
          variant="outline"
          size="sm"
          onPress={() => onDeletingChange(false)}
        >
          Keep workspace
        </SettingsButton>
      </AlertAction>
    </Alert>
  ) : null

  // A phone's page of one section: its title names it, so the card drops its
  // header.
  if (isPhone && section) {
    const open = getSection(section)
    return (
      <View className="gap-(--density-gap-24)">
        <View className="gap-(--density-4)">
          <AppShellPageTitle>{open?.label}</AppShellPageTitle>
          <Text tone="muted">{open?.description}</Text>
        </View>
        {section === "danger" ? deleting : null}
        <SettingsPageContext value>
          <SettingsSectionCard {...props} section={section} />
        </SettingsPageContext>
      </View>
    )
  }

  const unsaved: Partial<Record<SettingsSectionId, boolean>> = {
    workspace:
      isTextDirty(drafts.name, settings.name) ||
      drafts.address !== settings.address,
    access: drafts.domain.trim() !== "",
  }

  return (
    <View className="gap-(--density-gap-24)">
      <View className="gap-(--density-4)">
        <AppShellPageTitle>General</AppShellPageTitle>
        <Text tone="muted" accessibilityLiveRegion="polite">
          {lead}
        </Text>
      </View>
      {deleting}
      {section ? (
        <SettingsSectionCard {...props} section={section} />
      ) : (
        <SettingsIndex unsaved={unsaved} onOpen={props.onOpenSection} />
      )}
    </View>
  )
}

/** A phone's index of the sections, each opening its own page. */
function SettingsIndex({
  unsaved,
  onOpen,
}: {
  unsaved: Partial<Record<SettingsSectionId, boolean>>
  onOpen: (section: SettingsSectionId) => void
}) {
  return (
    <Card>
      <CardContent>
        <ItemGroup accessibilityLabel="Sections">
          {SETTINGS_SECTIONS.map(({ id, label, description, icon: Icon }) => (
            <Item
              key={id}
              size="sm"
              render={
                <Pressable
                  role="button"
                  accessibilityHint={description}
                  onPress={() => onOpen(id)}
                />
              }
            >
              <ItemMedia variant="icon">
                <Icon />
              </ItemMedia>
              <ItemContent>
                <ItemTitle>{label}</ItemTitle>
                <ItemDescription numberOfLines={2}>
                  {unsaved[id] ? "Unsaved changes" : description}
                </ItemDescription>
              </ItemContent>
              <ItemActions>
                <ChevronRightIcon aria-hidden />
              </ItemActions>
            </Item>
          ))}
        </ItemGroup>
      </CardContent>
    </Card>
  )
}

/** The open section's card. */
function SettingsSectionCard({
  workspace: { settings, statuses, save },
  color,
  onColorPreview,
  section,
  drafts,
  onDraftsChange,
  exporting,
  nextOwner,
  onNextOwnerChange,
  isDeleting,
  onDeletingChange,
}: SettingsGeneralProps & { section: SettingsSectionId }) {
  switch (section) {
    case "workspace":
      return (
        <SettingsWorkspaceCard
          name={settings.name}
          address={settings.address}
          logo={settings.logo}
          color={color}
          drafts={drafts}
          onDraftsChange={onDraftsChange}
          statuses={statuses}
          onSave={save}
        />
      )
    case "look":
      return (
        <SettingsLookCard
          name={settings.name}
          logo={settings.logo}
          brandColor={settings.brandColor}
          density={settings.density}
          statuses={statuses}
          onSave={save}
          onColorPreview={onColorPreview}
        />
      )
    case "region":
      return (
        <SettingsRegionCard
          language={settings.language}
          timeZone={settings.timeZone}
          weekStart={settings.weekStart}
          numberStyle={settings.numberStyle}
          currency={settings.currency}
          statuses={statuses}
          onSave={save}
        />
      )
    case "access":
      return (
        <SettingsAccessCard
          joinPolicy={settings.joinPolicy}
          domains={settings.domains}
          domainDraft={drafts.domain}
          onDomainDraftChange={(domain) => onDraftsChange({ domain })}
          requiresTwoFactor={settings.requiresTwoFactor}
          statuses={statuses}
          onSave={save}
        />
      )
    case "notifications":
      return (
        <SettingsNotificationsCard
          digest={settings.digest}
          alerts={settings}
          statuses={statuses}
          onSave={save}
        />
      )
    case "data":
      return (
        <SettingsDataCard
          retentionDays={settings.retentionDays}
          exporting={exporting}
          statuses={statuses}
          onSave={save}
        />
      )
    case "danger":
      return (
        <SettingsDangerCard
          name={settings.name}
          nextOwner={nextOwner}
          onNextOwnerChange={onNextOwnerChange}
          isDeleting={isDeleting}
          onDelete={() => onDeletingChange(true)}
        />
      )
  }
}
