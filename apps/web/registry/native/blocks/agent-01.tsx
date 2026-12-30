// A coding agent: sessions in the sidebar, the open one's conversation in the
// main area. Each reply says what it does as it goes, a line per piece of work
// that opens onto its output, and asks for approvals in place. One line over
// the composer holds what is happening now: the plan, the goal, the commands
// left running and the queue. runAgentReply stands in for your agent; the
// first session plays it as soon as it opens.
//
// The sessions, their goals and each reply live above the layout, so turning
// the device keeps them. Toasts report what a menu would open: mount your
// Toaster once, beside the app's portal host.
import * as React from "react"
import { View } from "react-native"
import {
  KeyboardAvoidingView,
  useKeyboardState,
} from "react-native-keyboard-controller"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import { useCSSVariable } from "uniwind"

import { useAgentSessions } from "@/registry/bases/__base__/blocks/agent-01/hooks/use-agent-sessions"
import { useAgentThread } from "@/registry/bases/__base__/blocks/agent-01/hooks/use-agent-thread"
import {
  type AgentModelSettings,
  DEFAULT_AGENT_EFFORT,
  DEFAULT_AGENT_MODEL,
} from "@/registry/bases/__base__/blocks/agent-01/lib/agent-models"
import {
  type AgentGoal,
  createAgentGoal,
} from "@/registry/bases/__base__/blocks/agent-01/lib/agent-session-model"
import { type AgentSession } from "@/registry/bases/__base__/blocks/agent-01/lib/agent-sessions"
import { type AgentStatus } from "@/registry/bases/__base__/lib/agent-status-model"
import { type ThreadTree } from "@/registry/bases/__base__/lib/thread-model"
import {
  getGoalSection,
  getTasksSection,
} from "@/registry/native/blocks/agent-01/components/agent-activity"
import { AgentComposer } from "@/registry/native/blocks/agent-01/components/agent-composer"
import { AgentHeader } from "@/registry/native/blocks/agent-01/components/agent-header"
import { AgentSidebar } from "@/registry/native/blocks/agent-01/components/agent-sidebar"
import { AgentThread } from "@/registry/native/blocks/agent-01/components/agent-thread"
import {
  reaches,
  useContentWidth,
} from "@/registry/native/hooks/use-content-width"
import { parseNumber } from "@/registry/native/lib/motion-tokens"
import {
  AppShell,
  AppShellMain,
  useAppShell,
} from "@/registry/native/ui/app-shell"

/** The website's 48rem of text, at 16pt to the rem. */
const TEXT_WIDTH = 48 * 16

export function Agent01({
  onSignOut,
}: {
  /** Signs the person out, from the menu under the navigation. */
  onSignOut?: () => void
}) {
  return (
    <AppShell storage={null} storageKey="agent-01">
      <Agent onSignOut={() => onSignOut?.()} />
    </AppShell>
  )
}

function Agent({ onSignOut }: { onSignOut: () => void }) {
  const agent = useAgentSessions()
  const { session } = agent

  return (
    <>
      <AgentSidebar
        sessions={agent.entries}
        activeId={agent.isNewSession ? null : session.id}
        onSelect={agent.select}
        onNewSession={agent.startNewSession}
        onSignOut={onSignOut}
      />
      {/* One thread per session: switching sessions stops the reply that runs. */}
      <AgentSessionView
        key={session.id}
        session={session}
        goal={agent.goal}
        onGoalChange={agent.setGoal}
        stoppedTasks={agent.stoppedTasks}
        onStopTask={agent.stopTask}
        onSave={agent.save}
        onStatus={agent.reportStatus}
        onNewSession={agent.startNewSession}
      />
    </>
  )
}

function AgentSessionView({
  session,
  goal,
  onGoalChange,
  stoppedTasks,
  onStopTask,
  onSave,
  onStatus,
  onNewSession,
}: {
  session: AgentSession
  goal?: AgentGoal
  onGoalChange: (goal: AgentGoal | undefined) => void
  stoppedTasks?: ReadonlySet<string>
  onStopTask: (taskId: string) => void
  onSave: (sessionId: string, tree: ThreadTree) => void
  onStatus: (sessionId: string, status: AgentStatus) => void
  onNewSession: () => void
}) {
  const { thread, isOpening, tasks, usage } = useAgentThread({
    session,
    goal,
    onGoalChange,
    stoppedTasks,
    onSave,
    onStatus,
  })
  const [settings, setSettings] = React.useState<AgentModelSettings>({
    modelId: DEFAULT_AGENT_MODEL,
    effort: DEFAULT_AGENT_EFFORT,
  })
  const { size } = useAppShell()
  const insets = useSafeAreaInsets()
  const isKeyboardVisible = useKeyboardState((state) => state.isVisible)
  const { width, onLayout } = useContentWidth()
  const [narrow, wide] = useCSSVariable(["--density-16", "--density-24"])
  const gap = parseNumber(narrow, 16)
  // The text and the composer share one column, whose gutter widens with it.
  const gutter = reaches(width, "2xl") ? parseNumber(wide, 24) : gap
  const column = React.useMemo(
    () => ({ maxWidth: TEXT_WIDTH + 2 * gutter, paddingHorizontal: gutter }),
    [gutter]
  )
  // On a phone the composer clears the home indicator, until the keyboard
  // covers it. The other sizes' main column is a card that stops above it.
  const composerBottom =
    size === "phone" && !isKeyboardVisible ? Math.max(gap, insets.bottom) : gap

  const activity = [
    ...(goal
      ? [
          getGoalSection({
            goal,
            onPauseChange: (isPaused) => onGoalChange({ ...goal, isPaused }),
            onClear: () => onGoalChange(undefined),
          }),
        ]
      : []),
    ...(tasks.length > 0
      ? [getTasksSection({ tasks, onStop: onStopTask })]
      : []),
  ]

  return (
    <AppShellMain>
      <AgentHeader
        title={session.title}
        repository={session.repository}
        branch={session.branch}
        onNewSession={onNewSession}
      />
      {/* The conversation and the composer make room for the keyboard. */}
      <KeyboardAvoidingView
        behavior="padding"
        automaticOffset
        style={{ flex: 1 }}
      >
        <View className="min-h-0 flex-1" onLayout={onLayout}>
          <AgentThread
            controller={thread}
            repository={session.repository}
            isOpening={isOpening}
            activity={activity}
            column={column}
            composerStyle={{ paddingBottom: composerBottom }}
            composer={(composer) => (
              <AgentComposer
                {...composer}
                onGoal={(objective) => onGoalChange(createAgentGoal(objective))}
                usage={usage}
                settings={settings}
                onSettingsChange={setSettings}
              />
            )}
          />
        </View>
      </KeyboardAvoidingView>
    </AppShellMain>
  )
}
