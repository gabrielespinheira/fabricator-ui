import { DatePicker } from "@/styles/base-fabricator/ui/date-picker"

export function DatePickerSizes() {
  return (
    <div className="flex w-full max-w-64 flex-col gap-(--density-gap-16)">
      <DatePicker
        aria-label="Small date"
        className="control-sm"
        defaultValue={new Date(2026, 10, 12)}
      />
      <DatePicker aria-label="Date" defaultValue={new Date(2026, 10, 12)} />
      <DatePicker
        aria-label="Large date"
        className="control-lg"
        defaultValue={new Date(2026, 10, 12)}
      />
    </div>
  )
}
