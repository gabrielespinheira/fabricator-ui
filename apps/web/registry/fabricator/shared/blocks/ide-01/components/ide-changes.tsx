"use client"

import * as React from "react"

import { ideIcons } from "@/registry/bases/__base__/blocks/ide-01/components/ide-icons"
import {
  IdeIconButton,
  IdeListSkeleton,
  IdeListTitle,
  IdeRow,
  IdeSideFrame,
  IdeStatusMark,
} from "@/registry/bases/__base__/blocks/ide-01/components/ide-parts"
import { useIdeContext } from "@/registry/bases/__base__/blocks/ide-01/hooks/use-ide"
import {
  formatCount,
  getFolder,
  getName,
  type IdeFile,
} from "@/registry/bases/__base__/blocks/ide-01/lib/ide-model"
import { Button } from "@/registry/bases/__base__/ui/button"
import { FileTreeIcon } from "@/registry/bases/__base__/ui/file-tree"
import { Textarea } from "@/registry/bases/__base__/ui/textarea"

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
  const messageRef = React.useRef<HTMLTextAreaElement>(null)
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
      <form
        className="flex flex-col gap-(--density-8) px-(--density-8) pb-(--density-12)"
        onSubmit={(event) => {
          event.preventDefault()
          send()
        }}
      >
        {changes.length > 0 && (
          <>
            <Textarea
              ref={messageRef}
              aria-label="What changed"
              aria-invalid={isAsked ? true : undefined}
              aria-describedby={isAsked ? "ide-message-error" : undefined}
              placeholder="What changed"
              rows={2}
              className="field-sizing-content max-h-40 min-h-0"
              value={message}
              onChange={(event) => {
                setMessage(event.target.value)
                setAsked(false)
              }}
              onKeyDown={(event) => {
                if (event.key !== "Enter" || !(event.metaKey || event.ctrlKey))
                  return
                event.preventDefault()
                send()
              }}
            />
            {isAsked && (
              <p
                id="ide-message-error"
                role="alert"
                className="text-(length:--type-sm-size) leading-(--type-sm-leading) text-destructive-text"
              >
                Say what changed first.
              </p>
            )}
            <Button type="submit" className="w-full">
              {staged.length > 0
                ? `Commit ${formatCount(count, "file")}`
                : `Commit all ${formatCount(count, "file")}`}
            </Button>
          </>
        )}
        {ahead > 0 && (
          <Button
            type="button"
            variant={changes.length > 0 ? "outline" : "default"}
            className="w-full"
            loading={isPushing}
            onClick={() => void push()}
          >
            {ideIcons.push}
            Push {formatCount(ahead, "commit")}
          </Button>
        )}
        {changes.length === 0 && (
          <p className="px-(--density-8) text-(length:--type-base-size) leading-(--type-base-leading) text-muted-foreground">
            {ahead > 0
              ? `Everything is committed to ${project?.branch}.`
              : `Nothing has changed since the last commit on ${project?.branch}.`}
          </p>
        )}
      </form>
      <div className="flex flex-col gap-(--density-8) px-(--density-8) pb-(--density-16)">
        {staged.length > 0 && (
          <section aria-label="Staged">
            <IdeListTitle
              count={staged.length}
              actions={
                <IdeIconButton
                  label="Unstage all"
                  size="icon-xs"
                  onClick={() => unstage(staged.map(({ path }) => path))}
                >
                  {ideIcons.unstage}
                </IdeIconButton>
              }
            >
              Staged
            </IdeListTitle>
            <ul>
              {staged.map((file) => (
                <li key={file.path}>
                  <ChangeRow
                    file={file}
                    view="staged"
                    actions={
                      <IdeIconButton
                        label={`Unstage ${getName(file.path)}`}
                        size="icon-xs"
                        onClick={() => unstage([file.path])}
                      >
                        {ideIcons.unstage}
                      </IdeIconButton>
                    }
                  />
                </li>
              ))}
            </ul>
          </section>
        )}
        {unstaged.length > 0 && (
          <section aria-label="Changes">
            <IdeListTitle
              count={unstaged.length}
              actions={
                <>
                  <IdeIconButton
                    label="Discard all"
                    size="icon-xs"
                    onClick={() => discard(unstaged.map(({ path }) => path))}
                  >
                    {ideIcons.undo}
                  </IdeIconButton>
                  <IdeIconButton
                    label="Stage all"
                    size="icon-xs"
                    onClick={() => stage(unstaged.map(({ path }) => path))}
                  >
                    {ideIcons.stage}
                  </IdeIconButton>
                </>
              }
            >
              {staged.length > 0 ? "Not staged" : "Changes"}
            </IdeListTitle>
            <ul>
              {unstaged.map((file) => (
                <li key={file.path}>
                  <ChangeRow
                    file={file}
                    view="unstaged"
                    actions={
                      <>
                        <IdeIconButton
                          label={`Discard ${getName(file.path)}`}
                          size="icon-xs"
                          onClick={() => discard([file.path])}
                        >
                          {ideIcons.undo}
                        </IdeIconButton>
                        <IdeIconButton
                          label={`Stage ${getName(file.path)}`}
                          size="icon-xs"
                          onClick={() => stage([file.path])}
                        >
                          {ideIcons.stage}
                        </IdeIconButton>
                      </>
                    }
                  />
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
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
      end={status && <IdeStatusMark status={status} />}
      onClick={() => show({ path: file.path, view }, { isPreview: true })}
    >
      {name}
    </IdeRow>
  )
}
