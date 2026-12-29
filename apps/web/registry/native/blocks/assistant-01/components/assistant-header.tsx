// The chat's name, which is the page's heading and opens the chat's menu. New
// chat comes along while the sidebar that holds it is out of sight, and so
// does the sidebar's toggle: while the sidebar shows, its own header has it.
import {
  ChartColumnIcon,
  SquarePenIcon,
} from "@fabricator-ui/icons-react-native"
import { View } from "react-native"

import { ASSISTANT_ARTIFACT_PANEL } from "@/registry/native/blocks/assistant-01/components/assistant-artifact-panel"
import {
  AssistantChatMenu,
  type AssistantChatMenuProps,
} from "@/registry/native/blocks/assistant-01/components/assistant-chat-menu"
import {
  AssistantIconButton,
  AssistantTitleMenu,
} from "@/registry/native/blocks/assistant-01/components/assistant-controls"
import {
  AppShellHeader,
  AppShellPanelTrigger,
} from "@/registry/native/ui/app-shell"
import { useSidebar } from "@/registry/native/ui/sidebar"

export function AssistantHeader({
  title,
  artifactTitle,
  menu,
  onNewChat,
}: {
  /** Null on a new chat, whose greeting is the heading. */
  title: string | null
  artifactTitle?: string
  menu: AssistantChatMenuProps
  onNewChat: () => void
}) {
  const { isMobile, state } = useSidebar()
  const isSidebarHidden = isMobile || state === "collapsed"

  return (
    <AppShellHeader trigger={isSidebarHidden ? "auto" : "never"}>
      {title !== null ? (
        // Alone at the start, the name sits on the header's edge; its
        // button's padding hangs out.
        <View
          className={
            isSidebarHidden
              ? "min-w-0 shrink"
              : "-ms-(--density-8) min-w-0 shrink"
          }
        >
          <AssistantTitleMenu title={title}>
            <AssistantChatMenu {...menu} />
          </AssistantTitleMenu>
        </View>
      ) : null}
      <View className="ms-auto shrink-0 flex-row items-center gap-(--density-4)">
        {title !== null && isSidebarHidden ? (
          <AssistantIconButton label="New chat" onPress={onNewChat}>
            <SquarePenIcon />
          </AssistantIconButton>
        ) : null}
      </View>
      {artifactTitle ? (
        <AppShellPanelTrigger panel={ASSISTANT_ARTIFACT_PANEL}>
          <ChartColumnIcon />
        </AppShellPanelTrigger>
      ) : null}
    </AppShellHeader>
  )
}
