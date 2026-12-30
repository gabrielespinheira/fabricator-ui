// The session's name, which is the page's heading, with the repository and
// branch the agent works on. New session comes along while the sidebar that
// holds it is out of sight, and so does the sidebar's toggle.
import { GitBranchIcon, SquarePenIcon } from "@fabricator-ui/icons-react-native"
import { View } from "react-native"

import { AppShellHeader } from "@/registry/native/ui/app-shell"
import { Button } from "@/registry/native/ui/button"
import { useSidebar } from "@/registry/native/ui/sidebar"
import { Text, TextStyle } from "@/registry/native/ui/text"

export function AgentHeader({
  title,
  repository,
  branch,
  onNewSession,
}: {
  title: string
  repository: string
  branch: string
  onNewSession: () => void
}) {
  const { isMobile, state } = useSidebar()
  const isSidebarHidden = isMobile || state === "collapsed"

  return (
    <AppShellHeader trigger={isSidebarHidden ? "auto" : "never"}>
      <View className="min-w-0 flex-1">
        <Text role="heading" weight="semibold" numberOfLines={1}>
          {title}
        </Text>
        <TextStyle className="text-muted-foreground">
          <View className="min-w-0 flex-row items-center gap-(--density-4)">
            <GitBranchIcon aria-hidden size={12} />
            <Text
              variant="xs"
              numberOfLines={1}
              className="min-w-0 shrink font-mono"
            >
              {repository} · {branch}
            </Text>
          </View>
        </TextStyle>
      </View>
      {isSidebarHidden ? (
        <Button
          variant="ghost"
          size="icon"
          accessibilityLabel="New session"
          onPress={onNewSession}
        >
          <SquarePenIcon />
        </Button>
      ) : null}
    </AppShellHeader>
  )
}
