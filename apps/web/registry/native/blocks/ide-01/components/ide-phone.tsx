import * as React from "react"
import { View } from "react-native"
import Animated, {
  FadeIn,
  FadeOut,
  ReduceMotion,
  SlideInRight,
  SlideOutRight,
} from "react-native-reanimated"

import {
  useIdeContext,
  useIdeVersion,
} from "@/registry/bases/__base__/blocks/ide-01/hooks/use-ide"
import {
  getName,
  type IdeTab,
} from "@/registry/bases/__base__/blocks/ide-01/lib/ide-model"
import { IdeFileView } from "@/registry/native/blocks/ide-01/components/ide-editors"
import {
  copyPath,
  useNaming,
} from "@/registry/native/blocks/ide-01/components/ide-explorer"
import { ideIcons } from "@/registry/native/blocks/ide-01/components/ide-icons"
import { IdePage } from "@/registry/native/blocks/ide-01/components/ide-parts"
import { useMotion } from "@/registry/native/lib/motion"
import {
  AppShellBottomBar,
  AppShellHeader,
} from "@/registry/native/ui/app-shell"
import {
  BottomNavAction,
  BottomNavGroup,
} from "@/registry/native/ui/bottom-nav"
import { Button } from "@/registry/native/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/registry/native/ui/dropdown-menu"
import { Text } from "@/registry/native/ui/text"

/**
 * A phone shows one file, or one change to read, over the list it's from,
 * which stays where it was scrolled.
 */
export function IdePhoneFile({ tab }: { tab: IdeTab }) {
  const {
    files,
    removeFile,
    runInEditor,
    save,
    setSettings,
    settings,
    stopReading,
  } = useIdeContext()
  const naming = useNaming()
  const motion = useMotion("sheet")
  const Enter = motion.isReduced ? FadeIn : SlideInRight
  const Exit = motion.isReduced ? FadeOut : SlideOutRight
  const { path, view } = tab
  const file = files.find((entry) => entry.path === path)

  return (
    <Animated.View
      entering={Enter.duration(motion.enterMs)
        .easing(motion.drawerEasing)
        .reduceMotion(ReduceMotion.Never)}
      exiting={Exit.duration(motion.exitMs)
        .easing(motion.drawerEasing)
        .reduceMotion(ReduceMotion.Never)}
      className="bg-app-shell-main absolute inset-0"
    >
      <AppShellHeader trigger="never">
        <Button
          variant="ghost"
          size="icon"
          accessibilityLabel="Back"
          className="relative -start-(--density-8)"
          onPress={stopReading}
        >
          {ideIcons.back}
        </Button>
        <Text
          role="heading"
          aria-level={1}
          weight="semibold"
          numberOfLines={1}
          className="min-w-0 flex-1"
        >
          {getName(path)}
          {view === "file" ? null : (
            <Text tone="muted" weight="regular">
              {view === "staged" ? "  staged" : "  changes"}
            </Text>
          )}
        </Text>
        <View className="shrink-0 flex-row items-center gap-(--density-4)">
          {file?.isDirty ? (
            <Button size="sm" onPress={() => void save([path])}>
              Save
            </Button>
          ) : null}
          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <Button variant="ghost" size="icon" accessibilityLabel="More" />
              }
            >
              {ideIcons.more}
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuGroup>
                {view === "file" ? (
                  <DropdownMenuItem onPress={() => runInEditor("goToLine")}>
                    Go to a line
                  </DropdownMenuItem>
                ) : null}
                <DropdownMenuItem
                  onPress={() =>
                    setSettings({ ...settings, isWrapped: !settings.isWrapped })
                  }
                >
                  {settings.isWrapped ? "Don’t wrap lines" : "Wrap lines"}
                </DropdownMenuItem>
                <DropdownMenuItem onPress={() => void copyPath(path)}>
                  Copy path
                </DropdownMenuItem>
              </DropdownMenuGroup>
              {file?.exists ? (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuGroup>
                    <DropdownMenuItem
                      onPress={() => naming.ask({ kind: "rename", path })}
                    >
                      Rename
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      variant="destructive"
                      onPress={() => {
                        removeFile(path)
                        stopReading()
                      }}
                    >
                      Delete
                    </DropdownMenuItem>
                  </DropdownMenuGroup>
                </>
              ) : null}
            </DropdownMenuContent>
          </DropdownMenu>
        </View>
      </AppShellHeader>
      <IdePage>
        <IdeFileView
          key={view === "file" ? "file" : `${view}:${path}`}
          tab={tab}
        />
      </IdePage>
      {view === "file" ? (
        <FileActions path={path} />
      ) : (
        <ChangeActions path={path} view={view} />
      )}
      {naming.dialog}
    </Animated.View>
  )
}

function FileActions({ path }: { path: string }) {
  const { files, project, runInEditor, show } = useIdeContext()
  // Every key can be the first to undo.
  useIdeVersion()
  const document = project?.getDocument(path)
  const file = files.find((entry) => entry.path === path)
  const change = file?.unstaged ? "unstaged" : file?.staged ? "staged" : null
  return (
    <AppShellBottomBar aria-label="File">
      <BottomNavGroup>
        <BottomNavAction
          icon={ideIcons.undo}
          label="Undo"
          disabled={!document?.canUndo}
          onPress={() => document?.undo()}
        />
        <BottomNavAction
          icon={ideIcons.redo}
          label="Redo"
          disabled={!document?.canRedo}
          onPress={() => document?.redo()}
        />
        <BottomNavAction
          icon={ideIcons.search}
          label="Find"
          onPress={() => runInEditor("find")}
        />
        <BottomNavAction
          icon={ideIcons.diff}
          label="Show changes"
          disabled={!change}
          onPress={() => {
            if (change) show({ path, view: change })
          }}
        />
      </BottomNavGroup>
    </AppShellBottomBar>
  )
}

function ChangeActions({
  path,
  view,
}: {
  path: string
  view: "staged" | "unstaged"
}) {
  const { discard, files, show, stage, stopReading, unstage } = useIdeContext()
  const canEdit = files.some((file) => file.path === path && file.exists)
  return (
    <AppShellBottomBar aria-label="Change">
      <BottomNavGroup>
        <BottomNavAction
          icon={ideIcons.code}
          label="Show the file"
          disabled={!canEdit}
          onPress={() => show({ path, view: "file" })}
        />
        {view === "unstaged" ? (
          <BottomNavAction
            icon={ideIcons.undo}
            label="Discard"
            onPress={() => {
              discard([path])
              stopReading()
            }}
          />
        ) : null}
      </BottomNavGroup>
      <BottomNavAction
        prominent
        showLabel
        icon={view === "staged" ? ideIcons.unstage : ideIcons.stage}
        label={view === "staged" ? "Unstage" : "Stage"}
        onPress={() => {
          if (view === "staged") unstage([path])
          else stage([path])
          stopReading()
        }}
      />
    </AppShellBottomBar>
  )
}
