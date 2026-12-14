import CalendarDemo from "@/examples/base/calendar-demo"
import { CanvasDemo } from "@/examples/base/canvas-demo"
import { DataTableDemo } from "@/examples/base/data-table-demo"
import { EventCalendarDemo } from "@/examples/base/event-calendar-demo"
import { HeatCalendarDemo } from "@/examples/base/heat-calendar-demo"
import KanbanDemo from "@/examples/base/kanban-demo"
import { StatusBarDemo } from "@/examples/base/status-bar-demo"

import { mountFixture } from "./mount"

mountFixture({
  "heat-calendar": HeatCalendarDemo,
  "event-calendar": EventCalendarDemo,
  "status-bar": StatusBarDemo,
  kanban: KanbanDemo,
  canvas: CanvasDemo,
  calendar: CalendarDemo,
  "data-table": DataTableDemo,
})
