// For people who run a move, a trip or a launch together, not only software.
// Home says what's due on any board and lets it be finished there. A board is
// its lists over a picture, and a card opens over it: what's ticked inside
// shows at once on the card behind.
//
// On a phone a board slides in over Home, one list at a time. Its back button
// and Android's both go back. Toasts report what happened: mount your Toaster
// once, beside the app's portal host.

import * as React from "react"
import { BackHandler, Keyboard, View } from "react-native"
import Animated, {
  FadeIn,
  FadeOut,
  ReduceMotion,
  SlideInRight,
  SlideOutRight,
} from "react-native-reanimated"

import { useBoards } from "@/registry/bases/__base__/blocks/boards-01/hooks/use-boards"
import { BoardsNewDialog } from "@/registry/native/blocks/boards-01/components/boards-background"
import { BoardsBoard } from "@/registry/native/blocks/boards-01/components/boards-board"
import { BOARDS_PROPERTY_ICONS } from "@/registry/native/blocks/boards-01/components/boards-card"
import { notifyBoards } from "@/registry/native/blocks/boards-01/components/boards-controls"
import { BoardsHome } from "@/registry/native/blocks/boards-01/components/boards-home"
import { BoardsSidebar } from "@/registry/native/blocks/boards-01/components/boards-nav"
import { BoardsSkeleton } from "@/registry/native/blocks/boards-01/components/boards-skeleton"
import { useMotion } from "@/registry/native/lib/motion"
import {
  AppShell,
  AppShellMain,
  useAppShell,
} from "@/registry/native/ui/app-shell"
import { Button } from "@/registry/native/ui/button"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/registry/native/ui/empty"
import { PropertyIconProvider } from "@/registry/native/ui/properties"

/** Android's back button steps back inside the block while `onBack` is set. */
function useBackStep(onBack: (() => void) | undefined) {
  const latest = React.useRef(onBack)
  React.useEffect(() => {
    latest.current = onBack
  })
  const isActive = onBack !== undefined
  // Registered once per stretch, so a sheet opened meanwhile, whose own
  // listener is newer, still closes first.
  React.useEffect(() => {
    if (!isActive) return
    const subscription = BackHandler.addEventListener(
      "hardwareBackPress",
      () => {
        latest.current?.()
        return true
      }
    )
    return () => subscription.remove()
  }, [isActive])
}

/** A phone's board, over Home, which stays where it was scrolled. */
function PhoneBoard({ children }: { children: React.ReactNode }) {
  const motion = useMotion("sheet")
  const Enter = motion.isReduced ? FadeIn : SlideInRight
  const Exit = motion.isReduced ? FadeOut : SlideOutRight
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
      {children}
    </Animated.View>
  )
}

function Boards() {
  const { size } = useAppShell()
  const isPhone = size === "phone"
  const boards = useBoards({
    onSaveError: () =>
      notifyBoards("Couldn’t save that change, so it was put back."),
  })
  const [isCreating, setCreating] = React.useState(false)
  const { status, board } = boards
  const isReady = status === "ready"
  const back = () => {
    Keyboard.dismiss()
    boards.goHome()
  }
  useBackStep(isPhone && board ? back : undefined)

  return (
    <>
      {isPhone ? null : (
        <BoardsSidebar
          boards={boards.boards}
          boardId={board?.id}
          onHome={boards.goHome}
          onOpenBoard={(id) => boards.openBoard(id)}
          onNewBoard={() => setCreating(true)}
        />
      )}
      <AppShellMain>
        {status === "loading" ? <BoardsSkeleton isPhone={isPhone} /> : null}
        {status === "error" ? (
          <Empty className="flex-1">
            <EmptyHeader>
              <EmptyTitle>Your boards didn’t load</EmptyTitle>
              <EmptyDescription>
                Check your connection. Nothing on them has changed.
              </EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              <Button variant="outline" onPress={boards.reload}>
                Try again
              </Button>
            </EmptyContent>
          </Empty>
        ) : null}
        {isReady && (isPhone || !board) ? (
          <View
            accessibilityElementsHidden={board !== undefined}
            importantForAccessibility={board ? "no-hide-descendants" : "auto"}
            className="min-h-0 flex-1"
          >
            <BoardsHome
              boards={boards}
              isPhone={isPhone}
              onNewBoard={() => setCreating(true)}
            />
          </View>
        ) : null}
        {isReady && board ? (
          isPhone ? (
            <PhoneBoard key={board.id}>
              <BoardsBoard boards={boards} board={board} onBack={back} />
            </PhoneBoard>
          ) : (
            <BoardsBoard key={board.id} boards={boards} board={board} />
          )
        ) : null}
      </AppShellMain>
      <BoardsNewDialog
        open={isCreating}
        onOpenChange={setCreating}
        onCreate={boards.addBoard}
      />
    </>
  )
}

export function Boards01() {
  return (
    <AppShell storage={null} storageKey="boards-01">
      <PropertyIconProvider icons={BOARDS_PROPERTY_ICONS}>
        <Boards />
      </PropertyIconProvider>
    </AppShell>
  )
}
