// Everything an Event Calendar and a Resource Timeline show around their
// grids, in one import: the header's parts, the details and forms an event
// opens, the dialogs and the messages. They read any `EventViewController`,
// so nothing here knows the calendar's engine or the timeline.
export {
  useEventForm,
  useEventFormState,
  type EventForm,
  type EventFormOptions,
} from "@/registry/fabricator/shared/hooks/use-event-form"
export {
  describeEventTime,
  EventPanelsProvider,
  startCreateAtNextSlot,
  useCommands,
  useEventCalendarContext,
  useEventPanels,
  useEventPanelsUi,
  type EventPanelAnchor,
  type EventPanelResource,
  type EventPanelsOptions,
  type EventPanelsUi,
} from "@/registry/native/ui/event-calendar-context"
export {
  EventCalendarCreateButton,
  EventCalendarMiniMonth,
  EventCalendarNavigation,
  EventCalendarSettings,
  EventCalendarSources,
  EventCalendarTitle,
  EventCalendarToday,
  EventCalendarViewSelect,
} from "@/registry/native/ui/event-calendar-controls"
export {
  EventCalendarEventActions,
  EventCalendarEventDetails,
} from "@/registry/native/ui/event-calendar-details"
export {
  EventCalendarDetails,
  EventCalendarFormDialog,
  EventCalendarMessages,
  EventCalendarQuickCreate,
  EventCalendarScopeDialog,
  EventPanels,
} from "@/registry/native/ui/event-calendar-dialogs"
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
} from "@/registry/native/ui/event-calendar-form"
