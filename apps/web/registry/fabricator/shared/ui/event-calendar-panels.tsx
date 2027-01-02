"use client"

// Everything an Event Calendar and a Resource Timeline show around their
// grids, in one import: the header's parts, the details and forms an event
// opens, its menu, the dialogs and the messages. They read any
// `EventViewController`, so nothing here knows FullCalendar or the timeline.
export {
  describeEventTime,
  EventPanelsProvider,
  findEventElement,
  startCreateAtNextSlot,
  TEXT_FIELDS,
  useCommands,
  useEventCalendarContext,
  useEventPanels,
  useEventPanelsUi,
  type EventPanelResource,
  type EventPanelsOptions,
  type EventPanelsUi,
  type EventShortcutRow,
} from "@/registry/bases/__base__/ui/event-calendar-context"
export {
  EventCalendarCreateButton,
  EventCalendarNavigation,
  EventCalendarSettings,
  EventCalendarSources,
  EventCalendarTitle,
  EventCalendarToday,
  EventCalendarViewSelect,
} from "@/registry/bases/__base__/ui/event-calendar-controls"
export {
  EventCalendarEventActions,
  EventCalendarEventDetails,
  EventCalendarEventMenu,
} from "@/registry/bases/__base__/ui/event-calendar-details"
export {
  EventCalendarDetails,
  EventCalendarFormDialog,
  EventCalendarMessages,
  EventCalendarQuickCreate,
  EventCalendarScopeDialog,
  EventCalendarShortcuts,
  EventPanels,
} from "@/registry/bases/__base__/ui/event-calendar-dialogs"
export {
  EventCalendarEventForm,
  EventFormActions,
  EventFormCalendar,
  EventFormDescription,
  EventFormLocation,
  EventFormRepeat,
  EventFormResource,
  EventFormSummary,
  EventFormTimes,
  EventFormTitle,
  type EventCalendarEventFormProps,
} from "@/registry/bases/__base__/ui/event-calendar-form"
export { EventCalendarMiniMonth } from "@/registry/bases/__base__/ui/event-calendar-mini-month"
export {
  useEventForm,
  useEventFormState,
  type EventForm,
  type EventFormOptions,
} from "@/registry/bases/__base__/hooks/use-event-form"
