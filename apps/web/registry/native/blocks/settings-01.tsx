// An admin changes how the workspace behaves and trusts that it saved.
// Choices save as they are made, text has its own Save, and the danger comes
// last. The website's App Shell, on touch: a phone opens on the index of the
// page's sections and opens each as a page of its own, with a back button
// (and Android's); a tablet and a desktop list the sections in the sidebar,
// under General, and show the open one beside it.
//
// Everything a person has started lives here, above the layout: the
// settings, the unsaved name, address and domain, the export, the transfer
// and the deletion. So moving between sections, turning the device and the
// theme switch keep them. Saves go through settings-api, which always
// arrives here: replace it with your own.
import * as React from "react"
import {
  ChevronLeftIcon,
  CopyIcon,
  HistoryIcon,
} from "@fabricator-ui/icons-react-native"
import * as Clipboard from "expo-clipboard"
import { BackHandler, Keyboard, type ScrollView } from "react-native"

import {
  SAMPLE_SETTINGS,
  WORKSPACE_ID,
} from "@/registry/bases/__base__/blocks/settings-01/lib/settings-data"
import {
  notifySaved,
  SettingsMenuItems,
} from "@/registry/native/blocks/settings-01/components/settings-controls"
import {
  getSection,
  type SettingsDrafts,
  SettingsGeneral,
  type SettingsSectionId,
} from "@/registry/native/blocks/settings-01/components/settings-general"
import { SettingsScrollContext } from "@/registry/native/blocks/settings-01/components/settings-section"
import { SettingsSidebar } from "@/registry/native/blocks/settings-01/components/settings-sidebar"
import { useSettingsExport } from "@/registry/native/blocks/settings-01/hooks/use-settings-export"
import { useWorkspaceSettings } from "@/registry/native/blocks/settings-01/hooks/use-workspace-settings"
import {
  AppShell,
  AppShellBreadcrumb,
  AppShellContent,
  AppShellHeader,
  AppShellHeaderActions,
  AppShellMain,
  useAppShell,
} from "@/registry/native/ui/app-shell"
import { Button } from "@/registry/native/ui/button"
import { toast } from "@/registry/native/ui/sonner"

/** Where a tablet and a desktop start: the first section. */
const FIRST_SECTION: SettingsSectionId = "workspace"

/** Android's back button steps back inside the block while `onBack` is set. */
function useBackStep(onBack: (() => void) | null) {
  const latest = React.useRef(onBack)
  React.useEffect(() => {
    latest.current = onBack
  })
  const isActive = onBack !== null
  // Registered once per stretch, so a dialog opened meanwhile, whose own
  // listener is newer, still closes first.
  React.useEffect(() => {
    if (!isActive) return
    const subscription = BackHandler.addEventListener(
      "hardwareBackPress",
      () => {
        if (!latest.current) return false
        latest.current()
        return true
      }
    )
    return () => subscription.remove()
  }, [isActive])
}

type Settings01Props = {
  /** Opens one of your pages by its address, such as "/settings/members". */
  onNavigate?: (href: string) => void
  /** Signs the person out, from the menu under the navigation. */
  onSignOut?: () => void
}

function Settings({ onNavigate, onSignOut }: Settings01Props) {
  const workspace = useWorkspaceSettings(SAMPLE_SETTINGS)
  const { settings } = workspace
  const [previewColor, setPreviewColor] = React.useState<string | null>(null)
  // A phone starts on the index; the open section is kept when it turns.
  const [section, setSection] = React.useState<SettingsSectionId | null>(null)
  const [drafts, setDrafts] = React.useState<SettingsDrafts>({
    name: SAMPLE_SETTINGS.name,
    address: SAMPLE_SETTINGS.address,
    domain: "",
  })
  const exporting = useSettingsExport()
  const [nextOwner, setNextOwner] = React.useState<string | null>(null)
  const [isDeleting, setDeleting] = React.useState(false)

  const { size } = useAppShell()
  const isPhone = size === "phone"
  const shown = isPhone ? section : (section ?? FIRST_SECTION)
  const color = previewColor ?? settings.brandColor
  const isSectionPage = isPhone && section !== null
  const scrollRef = React.useRef<React.ComponentRef<typeof ScrollView>>(null)

  const changeDrafts = React.useCallback(
    (next: Partial<SettingsDrafts>) =>
      setDrafts((current) => ({ ...current, ...next })),
    []
  )
  const openSection = (next: SettingsSectionId) => {
    Keyboard.dismiss()
    setSection(next)
  }
  const showIndex = () => {
    Keyboard.dismiss()
    setSection(null)
  }
  useBackStep(isSectionPage ? showIndex : null)

  const crumbs = isPhone
    ? [{ label: shown ? (getSection(shown)?.label ?? "") : "General" }]
    : [{ label: "Settings" }, { label: "General" }]

  return (
    <>
      <SettingsSidebar
        name={settings.name}
        logo={settings.logo}
        color={color}
        section={shown}
        onOpenSection={openSection}
        onOpenGeneral={() => (isPhone ? showIndex() : undefined)}
        onNavigate={onNavigate}
        onSignOut={onSignOut}
      />
      <AppShellMain>
        <AppShellHeader trigger={isSectionPage ? "never" : "auto"}>
          {isSectionPage ? (
            <Button
              variant="ghost"
              size="icon"
              accessibilityLabel="Back to General"
              onPress={showIndex}
              className="shrink-0"
            >
              <ChevronLeftIcon />
            </Button>
          ) : null}
          <AppShellBreadcrumb items={crumbs} />
          <AppShellHeaderActions
            menuLabel="Settings options"
            menu={
              <SettingsMenuItems
                items={[
                  {
                    id: "copy",
                    label: "Copy workspace ID",
                    icon: CopyIcon,
                    onSelect: () => {
                      void Clipboard.setStringAsync(WORKSPACE_ID)
                      notifySaved("Workspace ID copied")
                    },
                  },
                  {
                    id: "log",
                    label: "View change history",
                    icon: HistoryIcon,
                    onSelect: () => toast("The change history opens here."),
                  },
                ]}
              />
            }
          />
        </AppShellHeader>
        <AppShellContent ref={scrollRef} key={shown ?? "index"} size="sm">
          <SettingsScrollContext value={scrollRef}>
            <SettingsGeneral
              workspace={workspace}
              color={color}
              onColorPreview={setPreviewColor}
              section={shown}
              onOpenSection={openSection}
              isPhone={isPhone}
              drafts={drafts}
              onDraftsChange={changeDrafts}
              exporting={exporting}
              nextOwner={nextOwner}
              onNextOwnerChange={setNextOwner}
              isDeleting={isDeleting}
              onDeletingChange={setDeleting}
            />
          </SettingsScrollContext>
        </AppShellContent>
      </AppShellMain>
    </>
  )
}

export function Settings01(props: Settings01Props) {
  return (
    <AppShell storage={null} storageKey="settings-01">
      <Settings {...props} />
    </AppShell>
  )
}
