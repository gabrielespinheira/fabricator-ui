import * as React from "react"
import { EllipsisIcon, ListIcon } from "@fabricator-ui/icons-react-native"
import { ScrollView } from "react-native"

import {
  BOARD_ROWS,
  type BoardRows,
} from "@/registry/bases/__base__/blocks/board-01/lib/board-data"
import { SheetSurfaceScrollView } from "@/registry/native/lib/sheet-surface"
import { useAppShell } from "@/registry/native/ui/app-shell"
import { Button } from "@/registry/native/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/registry/native/ui/dialog"
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
} from "@/registry/native/ui/drawer"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/registry/native/ui/dropdown-menu"
import { toast } from "@/registry/native/ui/sonner"

export type BoardMenuEntry = {
  id: string
  label: string
  icon: React.ReactNode
  /** Last and alone, under a separator. */
  isDestructive?: boolean
  onSelect: () => void
}

/** The rest of the actions on one thing, behind an ellipsis. */
export function BoardMenuButton({
  label,
  size,
  entries,
}: {
  label: string
  size: "icon" | "icon-sm"
  entries: BoardMenuEntry[]
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button variant="ghost" size={size} accessibilityLabel={label} />
        }
      >
        <EllipsisIcon />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {entries.map((entry) => (
          <React.Fragment key={entry.id}>
            {entry.isDestructive ? <DropdownMenuSeparator /> : null}
            <DropdownMenuGroup>
              <DropdownMenuItem
                variant={entry.isDestructive ? "destructive" : "default"}
                onPress={entry.onSelect}
              >
                {entry.icon}
                {entry.label}
              </DropdownMenuItem>
            </DropdownMenuGroup>
          </React.Fragment>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

/** How the board is cut into rows, behind an icon that stays lit while it is. */
export function BoardRowsMenu({
  value,
  onValueChange,
}: {
  value: BoardRows
  onValueChange: (value: BoardRows) => void
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="ghost"
            size="icon-sm"
            accessibilityLabel="Rows"
            className={value === "none" ? undefined : "bg-hover"}
          />
        }
      >
        <ListIcon />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuRadioGroup
          value={value}
          onValueChange={(next) => {
            const option = BOARD_ROWS.find((entry) => entry.value === next)
            if (option) onValueChange(option.value)
          }}
        >
          {BOARD_ROWS.map((option) => (
            <DropdownMenuRadioItem
              key={option.value}
              value={option.value}
              closeOnClick
            >
              {option.label}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

/** Where a ticket is written: a dialog, or a drawer on phones. */
export function BoardDialog({
  open,
  onOpenChange,
  title,
  description,
  children,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description: string
  /** Its fields, then its buttons: `BoardDialogBody`, `BoardDialogFooter`. */
  children: React.ReactNode
}) {
  const { size } = useAppShell()
  if (size === "phone") {
    return (
      <Drawer open={open} onOpenChange={onOpenChange} showSwipeHandle>
        <DrawerContent>
          <BoardDialogContext value="drawer">
            <DrawerHeader>
              <DrawerTitle>{title}</DrawerTitle>
              <DrawerDescription>{description}</DrawerDescription>
            </DrawerHeader>
            {children}
          </BoardDialogContext>
        </DrawerContent>
      </Drawer>
    )
  }
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-130">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        {children}
      </DialogContent>
    </Dialog>
  )
}

const BoardDialogContext = React.createContext<"dialog" | "drawer">("dialog")

/** The fields, scrolling when the keyboard leaves them too little room. */
export function BoardDialogBody({ children }: { children: React.ReactNode }) {
  const isDrawer = React.use(BoardDialogContext) === "drawer"
  return isDrawer ? (
    <SheetSurfaceScrollView
      keyboardShouldPersistTaps="handled"
      className="shrink"
      contentContainerClassName="p-(--density-16)"
    >
      {children}
    </SheetSurfaceScrollView>
  ) : (
    <ScrollView
      keyboardShouldPersistTaps="handled"
      className="shrink"
      contentContainerClassName="pb-(--density-4)"
    >
      {children}
    </ScrollView>
  )
}

/** One line of buttons, wherever the form is. */
export function BoardDialogFooter({ children }: { children: React.ReactNode }) {
  const isDrawer = React.use(BoardDialogContext) === "drawer"
  return isDrawer ? (
    <DrawerFooter className="flex-row items-center">{children}</DrawerFooter>
  ) : (
    <DialogFooter className="flex-row items-center">{children}</DialogFooter>
  )
}

/** A short report of what just happened, with a way to it. */
export function notifyBoard(
  message: string,
  action?: { label: string; onPress: () => void }
) {
  toast(message, action && { action })
}
