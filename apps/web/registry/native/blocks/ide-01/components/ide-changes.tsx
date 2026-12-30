import * as React from "react"
import type { TextInput } from "react-native"
import { View } from "react-native"

import { useIdeContext } from "@/registry/bases/__base__/blocks/ide-01/hooks/use-ide"
import {
  formatCount,
  getFolder,
  getName,
  type IdeFile,
} from "@/registry/bases/__base__/blocks/ide-01/lib/ide-model"
import { ideIcons } from "@/registry/native/blocks/ide-01/components/ide-icons"
import {
  IdeIconButton,
  IdeListSkeleton,
  IdeListTitle,
  IdeRow,
  IdeSideFrame,
  IdeStatusMark,
} from "@/registry/native/blocks/ide-01/components/ide-parts"
import { Button } from "@/registry/native/ui/button"
import { FileTreeIcon } from "@/registry/native/ui/file-tree"
import { Text } from "@/registry/native/ui/text"
import { Textarea } from "@/registry/native/ui/textarea"

/** What the next commit takes, and what it would leave. */
export function IdeChanges() {
  const {
    ahead,
    changes,
    commit,
    discard,
    isPushing,
    message,
    project,
    push,
    setMessage,
    stage,
    status,
    unstage,
  } = useIdeContext()
  const messageRef = React.useRef<React.ComponentRef<typeof TextInput>>(null)
  const [isAsked, setAsked] = React.useState(false)
  const staged = changes.filter((file) => file.staged)
  const unstaged = changes.filter((file) => file.unstaged)
  const count = staged.length || unstaged.length

  function send() {
    if (count === 0) return
    if (!message.trim()) {
      setAsked(true)
      messageRef.current?.focus()
      return
    }
    messageRef.current?.blur()
    commit(message.trim())
  }

  if (status !== "ready")
    return (
      <IdeSideFrame title="Changes">
        <IdeListSkeleton />
      </IdeSideFrame>
    )
  return (
    <IdeSideFrame title="Changes">
      <View className="gap-(--density-8) px-(--density-8) pb-(--density-12)">
        {changes.length > 0 ? (
          <>
            <Textarea
              ref={messageRef}
              accessibilityLabel="What changed"
              aria-invalid={isAsked}
              placeholder="What changed"
              className="max-h-40 min-h-16"
              value={message}
              onChangeText={(next) => {
                setMessage(next)
                setAsked(false)
              }}
            />
            {isAsked ? (
              <Text role="alert" variant="sm" className="text-destructive-text">
                Say what changed first.
              </Text>
            ) : null}
            <Button onPress={send}>
              {staged.length > 0
                ? `Commit ${formatCount(count, "file")}`
                : `Commit all ${formatCount(count, "file")}`}
            </Button>
          </>
        ) : null}
        {ahead > 0 ? (
          <Button
            variant={changes.length > 0 ? "outline" : "default"}
            loading={isPushing}
            onPress={() => void push()}
          >
            {ideIcons.push}
            {`Push ${formatCount(ahead, "commit")}`}
          </Button>
        ) : null}
        {changes.length === 0 ? (
          <Text tone="muted" className="px-(--density-8)">
            {ahead > 0
              ? `Everything is committed to ${project?.branch}.`
              : `Nothing has changed since the last commit on ${project?.branch}.`}
          </Text>
        ) : null}
      </View>
      <View className="gap-(--density-8) px-(--density-8) pb-(--density-16)">
        {staged.length > 0 ? (
          <View accessibilityLabel="Staged">
            <IdeListTitle
              count={staged.length}
              actions={
                <IdeIconButton
                  label="Unstage all"
                  size="icon-sm"
                  onPress={() => unstage(staged.map(({ path }) => path))}
                >
                  {ideIcons.unstage}
                </IdeIconButton>
              }
            >
              Staged
            </IdeListTitle>
            {staged.map((file) => (
              <ChangeRow
                key={file.path}
                file={file}
                view="staged"
                actions={
                  <IdeIconButton
                    label={`Unstage ${getName(file.path)}`}
                    size="icon-sm"
                    onPress={() => unstage([file.path])}
                  >
                    {ideIcons.unstage}
                  </IdeIconButton>
                }
              />
            ))}
          </View>
        ) : null}
        {unstaged.length > 0 ? (
          <View accessibilityLabel="Changes">
            <IdeListTitle
              count={unstaged.length}
              actions={
                <>
                  <IdeIconButton
                    label="Discard all"
                    size="icon-sm"
                    onPress={() => discard(unstaged.map(({ path }) => path))}
                  >
                    {ideIcons.undo}
                  </IdeIconButton>
                  <IdeIconButton
                    label="Stage all"
                    size="icon-sm"
                    onPress={() => stage(unstaged.map(({ path }) => path))}
                  >
                    {ideIcons.stage}
                  </IdeIconButton>
                </>
              }
            >
              {staged.length > 0 ? "Not staged" : "Changes"}
            </IdeListTitle>
            {unstaged.map((file) => (
              <ChangeRow
                key={file.path}
                file={file}
                view="unstaged"
                actions={
                  <>
                    <IdeIconButton
                      label={`Discard ${getName(file.path)}`}
                      size="icon-sm"
                      onPress={() => discard([file.path])}
                    >
                      {ideIcons.undo}
                    </IdeIconButton>
                    <IdeIconButton
                      label={`Stage ${getName(file.path)}`}
                      size="icon-sm"
                      onPress={() => stage([file.path])}
                    >
                      {ideIcons.stage}
                    </IdeIconButton>
                  </>
                }
              />
            ))}
          </View>
        ) : null}
      </View>
    </IdeSideFrame>
  )
}

function ChangeRow({
  file,
  view,
  actions,
}: {
  file: IdeFile
  view: "staged" | "unstaged"
  actions: React.ReactNode
}) {
  const { show, tabs } = useIdeContext()
  const status = file[view]
  const name = getName(file.path)
  return (
    <IdeRow
      icon={<FileTreeIcon node={{ id: file.path, name }} />}
      description={getFolder(file.path)}
      isCurrent={tabs.active?.path === file.path && tabs.active.view === view}
      actions={actions}
      end={status ? <IdeStatusMark status={status} /> : null}
      onPress={() => show({ path: file.path, view }, { isPreview: true })}
    >
      {name}
    </IdeRow>
  )
}
