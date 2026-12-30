// Something outside a calendar that can go into it: a task, a job, a contact.
// Press it to pick it up, then tap a time on the calendar to place it there,
// or press it again to put it back. A finger that holds a row of a list
// scrolls or reorders it, so nothing here drags. The calendar's `place`
// command decides what the tap does.
import * as React from "react"
import { cn } from "cn"
import { type GestureResponderEvent, Pressable } from "react-native"

import { type EventDragItem } from "@/registry/fabricator/shared/hooks/use-event-commands"
import { type EventViewController } from "@/registry/fabricator/shared/hooks/use-event-store"
import { useFeedback } from "@/registry/native/lib/feedback"
import {
  EventPanelsContext,
  getFirstCalendar,
} from "@/registry/native/ui/event-calendar-context"
import { renderTextChildren } from "@/registry/native/ui/text"

type EventDragSourceProps<TData = unknown> = Omit<
  React.ComponentProps<typeof Pressable>,
  "children" | "disabled"
> & {
  /** What it becomes: its title, how long it takes, and more of the event. */
  item: EventDragItem<TData>
  /**
   * The calendar or timeline it goes into. When unset, the one around it, or
   * the first on the screen; name it to dim the item while it's in the hand.
   */
  calendar?: EventViewController<TData>
  disabled?: boolean
  children?: React.ReactNode
}

function EventDragSource<TData = unknown>({
  item,
  calendar: calendarProp,
  disabled = false,
  className,
  children,
  onPress,
  ...props
}: EventDragSourceProps<TData>) {
  const context = React.use(EventPanelsContext)
  const calendar =
    calendarProp ??
    (context?.calendar as EventViewController<TData> | undefined)
  const feedback = useFeedback()
  const isInHand = calendar?.grabbed?.item?.id === item.id
  return (
    <Pressable
      data-slot="event-drag-source"
      data-dragging={isInHand}
      accessibilityRole="button"
      accessibilityState={{ disabled, selected: isInHand }}
      disabled={disabled}
      className={cn("cn-event-drag-source", className)}
      onPress={(event: GestureResponderEvent) => {
        onPress?.(event)
        if (event.defaultPrevented) return
        const target =
          calendar ??
          (getFirstCalendar() as EventViewController<TData> | undefined)
        if (!target) return
        const isHeld = target.grabbed?.item?.id === item.id
        feedback(isHeld ? "dismiss" : "grab")
        if (isHeld) target.cancelGrab()
        else target.placeItem(item)
      }}
      {...props}
    >
      {renderTextChildren(children)}
    </Pressable>
  )
}

export { EventDragSource, type EventDragSourceProps }
