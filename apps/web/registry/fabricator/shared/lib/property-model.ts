import {
  compareCellValues,
  compareEmptyValues,
  type DataTableColumnType,
  type DataTableEmptyValues,
  type DataTableFilter,
  formatDataTableValue,
  getDefaultOperator,
  getFilterKind,
  getSearchText,
  isFilterActive,
  matchesFilter,
} from "./data-table-model"
import {
  checkPhoneNumber,
  formatPhoneNumber,
  getPhoneCountry,
  readPhoneInput,
  toPhoneNumber,
} from "./phone-model"
import { PROPERTY_LABELS, type PropertyFormat } from "./property-labels"
import {
  getPropertyType,
  type PropertyDefinition,
  type PropertyOption,
  type PropertyOptionGroup,
  type PropertyType,
  type PropertyTypeMap,
  readNumberSetting,
  readSwitchSetting,
  readTextSetting,
  resolveProperty,
} from "./property-types"

type PropertyFilter = DataTableFilter & { propertyId: string }
type PropertyFilterGroup = {
  match: "all" | "any"
  filters: readonly (PropertyFilter | PropertyFilterGroup)[]
}
type PropertySort = { propertyId: string; direction: "asc" | "desc" }

function getPropertyTableType(
  type: string,
  types?: PropertyTypeMap
): DataTableColumnType {
  const { filterAs, hasOptions } = getPropertyType(type, types)
  return filterAs ?? (hasOptions ? "status" : "text")
}

function getPropertyFilterKind(
  property: PropertyDefinition,
  types?: PropertyTypeMap
) {
  return getFilterKind(
    getPropertyTableType(resolveProperty(property).type, types)
  )
}

const LOCALE = "en-US"

/** An amount in a currency: the money type, or a number shown as currency. */
function isMoneyProperty(property: PropertyDefinition) {
  return (
    property.type === "money" ||
    readTextSetting(property, "numberFormat") === "currency"
  )
}

/** How a number is written, in full. A short form is only for reading. */
function getNumberOptions(property: PropertyDefinition) {
  const format = readTextSetting(property, "numberFormat")
  const decimals = readNumberSetting(property, "decimals")
  const display = readTextSetting(property, "currencyDisplay")
  const options: Intl.NumberFormatOptions = {
    useGrouping: format !== "plain",
    minimumFractionDigits: decimals ?? 0,
    ...(decimals === undefined
      ? undefined
      : { maximumFractionDigits: decimals }),
    ...(isMoneyProperty(property)
      ? {
          style: "currency",
          currency: readTextSetting(property, "currency") || "USD",
          ...(display === "code" || display === "narrowSymbol"
            ? { currencyDisplay: display }
            : undefined),
          ...(readTextSetting(property, "negative") === "parentheses"
            ? { currencySign: "accounting" }
            : undefined),
        }
      : undefined),
  }
  return options
}

/** What a number field needs to edit a property's value. */
function getNumberControl(property: PropertyDefinition) {
  return {
    min: readNumberSetting(property, "minimum"),
    max: readNumberSetting(property, "maximum"),
    // Zero can't step, so it means the same as none.
    step: readNumberSetting(property, "step") || undefined,
    format: getNumberOptions(property),
    suffix:
      readTextSetting(property, "numberFormat") === "percent"
        ? "%"
        : isMoneyProperty(property)
          ? ""
          : readTextSetting(property, "unit"),
  }
}

const numberFormats = new Map<string, Intl.NumberFormat>()

function getNumberFormat(property: PropertyDefinition, locale = LOCALE) {
  const options: Intl.NumberFormatOptions = {
    ...getNumberOptions(property),
    notation:
      readTextSetting(property, "numberFormat") === "compact"
        ? "compact"
        : "standard",
  }
  const key = `${locale}/${JSON.stringify(options)}`
  const cached = numberFormats.get(key)
  if (cached) return cached
  const created = new Intl.NumberFormat(locale, options)
  numberFormats.set(key, created)
  return created
}

/** A number in its property's format, without its unit. */
function formatPropertyNumber(
  property: PropertyDefinition,
  value: number,
  { locale }: PropertyFormat = {}
) {
  const text = getNumberFormat(property, locale).format(value)
  return readTextSetting(property, "numberFormat") === "percent"
    ? `${text}%`
    : text
}

/** How full a number's bar is. It fills at its largest value, or at 100. */
function getNumberRatio(property: PropertyDefinition, value: number) {
  const from = readNumberSetting(property, "minimum") ?? 0
  const to = readNumberSetting(property, "maximum") ?? 100
  return to > from ? Math.min(1, Math.max(0, (value - from) / (to - from))) : 0
}

const durationParts =
  /^(?:(\d+(?:\.\d+)?)\s*h(?:ours?|rs?)?)?\s*(?:(\d+)\s*m(?:in(?:ute)?s?)?)?$/i

/** Minutes, typed as "90", "1h 30m", "1.5h" or "1:30". */
function parseDuration(text: string): number | undefined {
  const input = text.trim()
  if (/^\d+$/.test(input)) return Number(input)
  const clock = /^(\d+):([0-5]\d)$/.exec(input)
  if (clock) return Number(clock[1]) * 60 + Number(clock[2])
  const parts = input ? durationParts.exec(input) : null
  if (!parts || (parts[1] === undefined && parts[2] === undefined))
    return undefined
  return Math.round(Number(parts[1] ?? 0) * 60) + Number(parts[2] ?? 0)
}

const typedTime =
  /^(\d{1,2})(?:(?::|\.)?(\d{2}))?(?::(\d{2}))?\s*(?:([ap])\.?\s*m?\.?)?$/i

/** A time of day, typed as "14:30", "1430", "9", "2:30 pm" or "12am". */
function parsePropertyTime(text: string): string | undefined {
  const parts = typedTime.exec(text.trim())
  if (!parts) return undefined
  let hours = Number(parts[1])
  const minutes = Number(parts[2] ?? 0)
  const meridiem = parts[4]?.toLowerCase()
  if (meridiem) {
    if (hours < 1 || hours > 12) return undefined
    hours = (hours % 12) + (meridiem === "p" ? 12 : 0)
  }
  if (hours > 23 || minutes > 59) return undefined
  const pad = (part: number) => String(part).padStart(2, "0")
  const seconds = parts[3] === undefined ? "" : `:${parts[3]}`
  if (seconds && Number(parts[3]) > 59) return undefined
  return `${pad(hours)}:${pad(minutes)}${seconds}`
}

const storedTime = /^([01]\d|2[0-3]):([0-5]\d)(?::([0-5]\d))?$/

/** A time property's value, "HH:mm" or "HH:mm:ss", as its parts. */
function readPropertyTime(value: unknown) {
  const parts = typeof value === "string" ? storedTime.exec(value) : null
  if (!parts) return null
  return {
    hours: Number(parts[1]),
    minutes: Number(parts[2]),
    seconds: parts[3] === undefined ? undefined : Number(parts[3]),
  }
}

const timeFormats = new Map<string, Intl.DateTimeFormat>()

/** A time of day in its property's hour cycle. */
function formatPropertyClock(
  property: PropertyDefinition,
  value: unknown,
  { locale = LOCALE }: PropertyFormat = {}
) {
  const time = readPropertyTime(value)
  if (!time) return typeof value === "string" ? value : ""
  const cycle = readTextSetting(property, "hourCycle")
  const key = `${locale}/${cycle}/${time.seconds !== undefined}`
  let format = timeFormats.get(key)
  if (!format) {
    format = new Intl.DateTimeFormat(locale, {
      hour: cycle === "24" ? "2-digit" : "numeric",
      minute: "2-digit",
      second: time.seconds === undefined ? undefined : "2-digit",
      hourCycle: cycle === "24" ? "h23" : cycle === "12" ? "h12" : undefined,
    })
    timeFormats.set(key, format)
  }
  return format.format(
    new Date(2000, 0, 1, time.hours, time.minutes, time.seconds ?? 0)
  )
}

function formatDuration(
  minutes: number,
  { labels = PROPERTY_LABELS }: PropertyFormat = {}
) {
  return labels.duration(Math.floor(minutes / 60), Math.round(minutes % 60))
}

function formatPropertyValue(
  source: PropertyDefinition,
  value: unknown,
  types?: PropertyTypeMap,
  format: PropertyFormat = {}
): string {
  const { labels = PROPERTY_LABELS } = format
  const property = resolveProperty(source)
  const custom = getPropertyType(property.type, types).format
  if (custom) return custom(value, property)
  const type = getPropertyTableType(property.type, types)
  if (property.type === "progress") {
    const progress = getPropertyProgress(value)
    return progress ? `${progress.done}/${progress.total}` : ""
  }
  if (value === null || value === undefined || value === "") return ""
  if (property.type === "files")
    return readPropertyFiles(value)
      .map(({ name }) => name)
      .join(", ")
  if (property.type === "money" && typeof value === "number")
    return formatPropertyNumber(property, value, format)
  if (property.type === "switch" && typeof value === "boolean")
    return value ? labels.on : labels.off
  if (property.type === "time")
    return formatPropertyClock(property, value, format)
  if (property.type === "phone") return formatPropertyLink(property, value)
  if (property.type === "number" && typeof value === "number") {
    const unit = readTextSetting(property, "unit")
    const text = formatPropertyNumber(property, value, format)
    return unit ? `${text} ${unit}` : text
  }
  if (property.type === "duration" && typeof value === "number")
    return formatDuration(value, format)
  if (type === "date")
    return formatPropertyDateValue(property, value, null, format)
  if (type === "boolean" && typeof value === "boolean")
    return value ? labels.yes : labels.no
  if (property.options || type === "tags")
    return getSearchText(value, property.options)
  return formatDataTableValue(type, value, { locale: format.locale })
}

// The words a name is likely to use, most specific first.
const typeHints: readonly (readonly [RegExp, PropertyType])[] = [
  [/\b(e-?mail)\b/i, "email"],
  [/\b(phone|mobile|tel)\b/i, "phone"],
  [/\b(url|link|website|site)\b/i, "url"],
  [/\b(date|deadline|due|start|end|day)\b/i, "date"],
  [
    /\b(assignee|owner|person|people|author|reviewer|lead|member)s?\b/i,
    "person",
  ],
  [/\b(status|stage|state|phase)\b/i, "status"],
  [/\b(labels|tags|topics|platforms|skills|categories)\b/i, "multi-select"],
  [/\b(priority|type|team|severity|category|size|label|tag)\b/i, "select"],
  [/\b(price|cost|amount|budget|revenue|salary|fee|spend)\b/i, "money"],
  [/\b(estimate|points|count|number|hours|score)\b/i, "number"],
  [
    /\b(file|attachment|image|photo|picture|cover|media|document)s?\b/i,
    "files",
  ],
  [/\b(duration|effort|time spent|length)\b/i, "duration"],
  [/\b(colou?r)\b/i, "color"],
  [/\b(location|address|place|city|venue)\b/i, "location"],
  [/\b(rating|stars)\b/i, "rating"],
  [/^(is|has|can|should)\b|\b(done|approved|blocked)\b/i, "checkbox"],
]

function suggestPropertyType(name: string): PropertyType {
  return typeHints.find(([words]) => words.test(name))?.[1] ?? "text"
}

const dayPattern = /^(\d{4})-(\d{2})-(\d{2})$/

/** A date-only value is that day wherever it is read; a time is an instant. */
function parsePropertyDay(value: unknown): Date | null {
  const match = typeof value === "string" ? dayPattern.exec(value.trim()) : null
  if (match)
    return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
  const time =
    value instanceof Date
      ? value.getTime()
      : typeof value === "number"
        ? value
        : typeof value === "string"
          ? Date.parse(value)
          : Number.NaN
  return Number.isFinite(time) ? new Date(time) : null
}

function toPropertyDay(date: Date) {
  const pad = (part: number) => String(part).padStart(2, "0")
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

function countDays(from: Date, to: Date) {
  const day = (date: Date) =>
    Date.UTC(date.getFullYear(), date.getMonth(), date.getDate())
  return Math.round((day(to) - day(from)) / 86_400_000)
}

type PropertyDateValue = {
  start: string
  end: string | null
  hasTime: boolean
}

const timePattern = /T\d{2}:\d{2}/

/** A day, a time or a range, read the same way whatever it was saved as. */
function toPropertyDate(value: unknown): PropertyDateValue | null {
  const isRange = !!value && typeof value === "object" && "start" in value
  const first: unknown = isRange ? value.start : value
  const last: unknown = isRange && "end" in value ? value.end : null
  const day = parsePropertyDay(first)
  if (!day) return null
  const start = typeof first === "string" ? first.trim() : day.toISOString()
  const end =
    typeof last === "string" && parsePropertyDay(last) ? last.trim() : null
  return {
    start,
    end,
    hasTime: timePattern.test(start) || (!!end && timePattern.test(end)),
  }
}

type DateFormatName = "relative" | "short" | "long" | "numeric" | "iso"

const dateFormatNames: readonly DateFormatName[] = [
  "relative",
  "short",
  "long",
  "numeric",
  "iso",
]

// A cached Intl formatter keeps its original system zone. Format in UTC
// using the local calendar fields for each instant, even after a zone change.
const dateFormats = new Map<string, Intl.DateTimeFormat>()

function getDateFormat(
  locale: string,
  name: Exclude<DateFormatName, "iso">,
  hasYear: boolean
) {
  const key = `${locale}/${name}/${hasYear}`
  const cached = dateFormats.get(key)
  if (cached) return cached
  const created = new Intl.DateTimeFormat(
    locale,
    name === "long"
      ? { timeZone: "UTC", month: "long", day: "numeric", year: "numeric" }
      : name === "numeric"
        ? { timeZone: "UTC", month: "numeric", day: "numeric", year: "numeric" }
        : {
            timeZone: "UTC",
            month: "short",
            day: "numeric",
            year: hasYear ? "numeric" : undefined,
          }
  )
  dateFormats.set(key, created)
  return created
}

/** `today` is null on the server, so its text and the browser's first agree. */
function formatPropertyDate(
  value: unknown,
  today: Date | null,
  locale = LOCALE,
  format: DateFormatName = "relative",
  labels = PROPERTY_LABELS
) {
  const date = parsePropertyDay(value)
  if (!date) return ""
  if (format === "iso") return toPropertyDay(date)
  if (today && format === "relative") {
    const days = countDays(today, date)
    if (days === 0) return labels.today
    if (days === 1) return labels.tomorrow
    if (days === -1) return labels.yesterday
  }
  return getDateFormat(
    locale,
    format,
    !!today && date.getFullYear() !== today.getFullYear()
  ).format(
    date.setUTCFullYear(date.getFullYear(), date.getMonth(), date.getDate())
  )
}

const dateTimeFormats = new Map<string, Intl.DateTimeFormat>()

function formatPropertyTime(
  property: PropertyDefinition,
  value: string,
  locale = LOCALE
) {
  const date = parsePropertyDay(value)
  if (!date) return ""
  const cycle = readTextSetting(property, "hourCycle")
  const hourCycle = cycle === "24" ? "h23" : cycle === "12" ? "h12" : undefined
  const key = `${locale}/${hourCycle}`
  let format = dateTimeFormats.get(key)
  if (!format) {
    format = new Intl.DateTimeFormat(locale, {
      hour: "numeric",
      minute: "2-digit",
      hourCycle,
      timeZone: "UTC",
    })
    dateTimeFormats.set(key, format)
  }
  return format.format(Date.UTC(1970, 0, 1, date.getHours(), date.getMinutes()))
}

/** A date property's value in its own format. */
function formatPropertyDateValue(
  property: PropertyDefinition,
  value: unknown,
  today: Date | null,
  { locale, labels }: PropertyFormat = {}
) {
  const date = toPropertyDate(value)
  if (!date) return ""
  const chosen = readTextSetting(property, "dateFormat")
  const format = dateFormatNames.find((name) => name === chosen) ?? "relative"
  const write = (part: string) => {
    const day = formatPropertyDate(part, today, locale, format, labels)
    return timePattern.test(part)
      ? `${day}, ${formatPropertyTime(property, part, locale)}`
      : day
  }
  return date.end
    ? `${write(date.start)} – ${write(date.end)}`
    : write(date.start)
}

function isPropertyOverdue(value: unknown, today: Date | null) {
  const date = toPropertyDate(value)
  const day = date && parsePropertyDay(date.end ?? date.start)
  return !!day && !!today && countDays(today, day) < 0
}

type PropertyFile = {
  id: string
  name: string
  /** Where it is; empty while only its `reference` is known. */
  url: string
  /** The app's own way to name it, which `getFileSource` turns into a link. */
  reference?: string
  /** A MIME type; the name's extension says it otherwise. */
  type?: string
  size?: number
  /** A smaller picture of it, for cards and rows. */
  thumbnail?: string
}

function getFileName(address: string) {
  const path = address.replace(/[?#][\s\S]*/, "")
  const name = path.slice(path.lastIndexOf("/") + 1)
  return decodeURIComponent(name) || address
}

/** The files a value holds: addresses, or records with a name and an address. */
function readPropertyFiles(value: unknown): PropertyFile[] {
  const entries: unknown[] = Array.isArray(value) ? value : [value]
  return entries.flatMap((entry) => {
    if (typeof entry === "string")
      return entry ? [{ id: entry, name: getFileName(entry), url: entry }] : []
    if (!entry || typeof entry !== "object") return []
    const read = (key: string) => {
      const part: unknown = Reflect.get(entry, key)
      return typeof part === "string" && part ? part : undefined
    }
    const reference = read("reference")
    const url = read("url") ?? ""
    const key = url || reference
    if (!key) return []
    const size: unknown = Reflect.get(entry, "size")
    return [
      {
        id: read("id") ?? key,
        name: read("name") ?? getFileName(key),
        url,
        ...(reference ? { reference } : undefined),
        ...(read("type") ? { type: read("type") } : undefined),
        ...(typeof size === "number" ? { size } : undefined),
        ...(read("thumbnail") ? { thumbnail: read("thumbnail") } : undefined),
      },
    ]
  })
}

const imageName = /\.(avif|bmp|gif|heic|jpe?g|png|svg|webp)$/i
const videoName = /\.(m4v|mov|mp4|ogv|webm)$/i
const audioName = /\.(aac|flac|m4a|mp3|oga|ogg|opus|wav)$/i

function isImageFile(file: PropertyFile) {
  if (file.type) return file.type.startsWith("image/")
  return (
    file.url.startsWith("data:image/") ||
    imageName.test(file.name) ||
    imageName.test(file.url.replace(/[?#][\s\S]*/, ""))
  )
}

type PropertyFileKind = "image" | "svg" | "video" | "audio" | "file"

/** What a file is, for how it previews: by its MIME type, or its name. */
function getFileKind(file: PropertyFile): PropertyFileKind {
  const path = file.url.replace(/[?#][\s\S]*/, "")
  const named = (pattern: RegExp) =>
    pattern.test(file.name) || pattern.test(path)
  if (file.type) {
    if (file.type === "image/svg+xml") return "svg"
    if (file.type.startsWith("image/")) return "image"
    if (file.type.startsWith("video/")) return "video"
    if (file.type.startsWith("audio/")) return "audio"
    return "file"
  }
  if (file.url.startsWith("data:image/svg") || named(/\.svg$/i)) return "svg"
  if (isImageFile(file)) return "image"
  if (named(videoName)) return "video"
  if (named(audioName)) return "audio"
  return "file"
}

/** A name as its stem and extension, so a trimmed name can keep what kind
 *  of file it is: "Discovery c….m4a". Dotfiles and long tails have none. */
function splitFileName(name: string) {
  const match = /^(.+)(\.[\w-]{1,8})$/.exec(name)
  return match?.[1] && match[2]
    ? { stem: match[1], extension: match[2] }
    : { stem: name, extension: "" }
}

/** Where a file opens. Scripts and inline documents don't. */
function getFileLink({ url }: PropertyFile) {
  if (!url) return undefined
  return /^(https?:|blob:|data:image\/)/i.test(url) || !/^[\w+.-]+:/.test(url)
    ? url
    : undefined
}

/** The picture a card or a record shows for a property: its first one. */
function getPropertyCover(property: PropertyDefinition, value: unknown) {
  if (property.type !== "files") return null
  return readPropertyFiles(value).find(isImageFile) ?? null
}

/** Where covers come from: the property chosen, or the first that holds files. */
function getCoverProperty(
  properties: readonly PropertyDefinition[],
  id: string | null | undefined
) {
  if (id === null) return undefined
  return properties.find(
    (property) =>
      property.type === "files" && (id === undefined || property.id === id)
  )
}

const acceptTypes: Record<string, string | undefined> = {
  images: "image/*",
  media: "image/*,video/*",
  audio: "audio/*",
  documents: ".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.md,.csv",
}

/** What a files property takes, as a file picker's limits. */
function getFileLimits(property: PropertyDefinition) {
  const size = readNumberSetting(property, "maxSize")
  return {
    accept: acceptTypes[readTextSetting(property, "accept")],
    maxFiles: readNumberSetting(property, "maxFiles"),
    maxSize: size === undefined ? undefined : size * 1024 * 1024,
  }
}

/** How files get into a property: from the device, by address, or neither. */
function getFileSources(property: PropertyDefinition, canUpload: boolean) {
  const canLink = readSwitchSetting(property, "allowsLinks")
  return { canUpload, canLink, canAdd: canUpload || canLink }
}

/** Done of total, for sub-tasks and checklists. */
function getPropertyProgress(value: unknown) {
  if (!value || typeof value !== "object") return null
  if (!("done" in value) || !("total" in value)) return null
  const { done, total } = value
  if (typeof done !== "number" || typeof total !== "number" || total <= 0)
    return null
  return { done, total, ratio: Math.min(1, Math.max(0, done / total)) }
}

/** Whether there is anything to show for a property. */
function hasPropertyValue(
  source: PropertyDefinition,
  value: unknown,
  types?: PropertyTypeMap
) {
  const property = resolveProperty(source)
  const isEmpty = getPropertyType(property.type, types).isEmpty
  if (isEmpty) return !isEmpty(value, property)
  if (property.type === "progress") return getPropertyProgress(value) !== null
  if (property.type === "checkbox" || property.type === "switch")
    return value === true
  if (property.type === "files") return readPropertyFiles(value).length > 0
  if (Array.isArray(value)) return value.length > 0
  return value !== null && value !== undefined && value !== ""
}

/** Whether a record shows the row. */
function isPropertyShown(
  property: PropertyDefinition,
  value: unknown,
  types?: PropertyTypeMap
) {
  if (property.visibility === "hide") return false
  return (
    property.visibility !== "hide-empty" ||
    hasPropertyValue(property, value, types)
  )
}

/** What a new record starts with, by property. */
function getPropertyDefaults(properties: readonly PropertyDefinition[]) {
  return Object.fromEntries(
    properties.flatMap(({ id, defaultValue }) =>
      defaultValue === undefined ? [] : [[id, defaultValue]]
    )
  )
}

function isMultiProperty(property: PropertyDefinition) {
  return (
    property.type === "multi-select" ||
    property.type === "files" ||
    readSwitchSetting(property, "isMultiple")
  )
}

/** Whether a value is picked from the property's options. */
function isChoiceProperty(
  property: PropertyDefinition,
  types?: PropertyTypeMap
) {
  return (
    !!property.options &&
    (["person", "relation"].includes(property.type) ||
      !!getPropertyType(property.type, types).hasOptions)
  )
}

/** Options by where a status stands, or all together when none say. */
function getChoiceGroups(
  options: readonly PropertyOption[],
  labels = PROPERTY_LABELS
) {
  if (!options.some(({ group }) => group))
    return [{ id: "all", name: null, options: [...options] }]
  const ids: readonly (PropertyOptionGroup | undefined)[] = [
    "todo",
    "inProgress",
    "complete",
    undefined,
  ]
  return ids.flatMap((id) => {
    const own = options.filter(({ group }) => group === id)
    return own.length
      ? [
          {
            id: id ?? "other",
            name: labels[id ?? "other"],
            options: own,
          },
        ]
      : []
  })
}

function readPropertyKeys(value: unknown): string[] {
  const entries: unknown[] = Array.isArray(value) ? value : [value]
  return entries.filter(
    (entry): entry is string => typeof entry === "string" && entry !== ""
  )
}

/** The options a value names. One that is gone keeps its raw text. */
function getPropertyValueOptions(
  property: PropertyDefinition,
  value: unknown
): PropertyOption[] {
  return readPropertyKeys(value).map(
    (key) =>
      property.options?.find((option) => option.value === key) ?? {
        value: key,
        label: key,
      }
  )
}

function togglePropertyOption(
  property: PropertyDefinition,
  value: unknown,
  key: string
): string | string[] | null {
  const keys = readPropertyKeys(value)
  const isPicked = keys.includes(key)
  if (!isMultiProperty(property))
    return isPicked && !property.required ? null : key
  if (!isPicked) return [...keys, key]
  return property.required && keys.length === 1
    ? keys
    : keys.filter((entry) => entry !== key)
}

/** The option filter a property has in a view, as picked values. */
function getOptionFilter(
  filters: PropertyFilterGroup | undefined,
  propertyId: string
): readonly string[] {
  const filter = filters?.filters.find(
    (entry) => "propertyId" in entry && entry.propertyId === propertyId
  )
  return filter && "value" in filter && Array.isArray(filter.value)
    ? filter.value
    : []
}

function toggleOptionFilter(
  filters: PropertyFilterGroup | undefined,
  property: PropertyDefinition,
  key: string,
  types?: PropertyTypeMap
): PropertyFilterGroup | undefined {
  const picked = getOptionFilter(filters, property.id)
  const value = picked.includes(key)
    ? picked.filter((entry) => entry !== key)
    : [...picked, key]
  const others =
    filters?.filters.filter(
      (entry) => !("propertyId" in entry) || entry.propertyId !== property.id
    ) ?? []
  const next = value.length
    ? [
        ...others,
        {
          propertyId: property.id,
          operator: getDefaultOperator(getPropertyFilterKind(property, types)),
          value,
        },
      ]
    : others
  return next.length
    ? { match: filters?.match ?? "all", filters: next }
    : undefined
}

type PropertyGlyph =
  | {
      kind: "status"
      state: "backlog" | "todo" | "active" | "done" | "canceled"
      ratio: number
    }
  | { kind: "priority"; level: 0 | 1 | 2 | 3 | 4 }

const glyphs: Record<string, PropertyGlyph> = {
  "status-backlog": { kind: "status", state: "backlog", ratio: 0 },
  "status-todo": { kind: "status", state: "todo", ratio: 0 },
  "status-started": { kind: "status", state: "active", ratio: 0.25 },
  "status-progress": { kind: "status", state: "active", ratio: 0.5 },
  "status-review": { kind: "status", state: "active", ratio: 0.75 },
  "status-done": { kind: "status", state: "done", ratio: 1 },
  "status-canceled": { kind: "status", state: "canceled", ratio: 0 },
  "priority-none": { kind: "priority", level: 0 },
  "priority-low": { kind: "priority", level: 1 },
  "priority-medium": { kind: "priority", level: 2 },
  "priority-high": { kind: "priority", level: 3 },
  "priority-urgent": { kind: "priority", level: 4 },
}

const groupGlyphs: Record<PropertyOptionGroup, string> = {
  todo: "status-todo",
  inProgress: "status-progress",
  complete: "status-done",
}

/** The built-in drawing an option or a column names, if it names one. */
function getPropertyGlyph({
  icon,
  group,
}: {
  icon?: string
  group?: PropertyOptionGroup
}): PropertyGlyph | null {
  const name = icon ?? (group ? groupGlyphs[group] : undefined)
  if (!name || !Object.hasOwn(glyphs, name)) return null
  return glyphs[name] ?? null
}

function getPropertyLink(type: string, value: unknown) {
  if (typeof value !== "string" || !value) return undefined
  if (type === "location")
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(value)}`
  const link =
    type === "email"
      ? `mailto:${value}`
      : type === "phone"
        ? `tel:${value.replace(/\s/g, "")}`
        : value
  return /^(https?:\/\/|mailto:|tel:)[^\s]+$/i.test(link) ? link : undefined
}

/** Where a phone number is read: its dial code and the default country. */
function getPhoneOptions(property: PropertyDefinition) {
  return {
    display:
      readTextSetting(property, "display") === "national"
        ? ("national" as const)
        : ("international" as const),
    defaultCountry: readTextSetting(property, "defaultCountry"),
  }
}

/**
 * An address as people know it: its site, unless the property shows it all,
 * and a phone number grouped as its country writes it.
 */
function formatPropertyLink(property: PropertyDefinition, value: unknown) {
  if (typeof value !== "string") return ""
  if (property.type === "phone")
    return formatPhoneNumber(value, getPhoneOptions(property))
  if (
    property.type !== "url" ||
    readTextSetting(property, "display") === "full"
  )
    return value
  const host = /^https?:\/\/(?:www\.)?([^/?#]+)/i.exec(value)
  return host?.[1] ?? value
}

/**
 * The label column's limits in pixels: a label keeps its icon and a short
 * name, and the value keeps room for a date or two chips.
 */
const PROPERTY_LABEL_WIDTH = {
  min: 80,
  valueMin: 128,
  step: 8,
  largeStep: 40,
} as const

/** A label column width that fits a list this wide, in whole pixels. */
function clampPropertyLabelWidth(width: number, listWidth: number) {
  const max = Math.max(
    PROPERTY_LABEL_WIDTH.min,
    listWidth - PROPERTY_LABEL_WIDTH.valueMin
  )
  return Math.round(Math.min(Math.max(width, PROPERTY_LABEL_WIDTH.min), max))
}

/** The width a key moves the column divider to, or null for other keys. */
function stepPropertyLabelWidth(
  width: number,
  key: string,
  listWidth: number,
  isLarge = false
) {
  const step = isLarge
    ? PROPERTY_LABEL_WIDTH.largeStep
    : PROPERTY_LABEL_WIDTH.step
  const next =
    key === "ArrowLeft"
      ? width - step
      : key === "ArrowRight"
        ? width + step
        : key === "Home"
          ? -Infinity
          : key === "End"
            ? Infinity
            : null
  return next === null ? null : clampPropertyLabelWidth(next, listWidth)
}

const typedNumber = /^[-+]?[^\d.\-+\sa-z]?\s*(\d[\d,]*(?:\.\d+)?|\.\d+)\s*%?$/i

function parseNumber(input: string): number | undefined {
  // An accounting negative: "(1,200)" or "(€1,200)".
  const bracketed = /^\((.+)\)$/.exec(input)
  if (bracketed) {
    const inner = parseNumber(bracketed[1] ?? "")
    return inner === undefined ? undefined : -Math.abs(inner)
  }
  const text = input
  const digits = typedNumber.exec(text)?.[1]
  if (!digits) return undefined
  const number = Number(digits.replaceAll(",", ""))
  if (!Number.isFinite(number)) return undefined
  return text.startsWith("-") ? -number : number
}

const bareSite = /^[\w-]+(\.[\w-]+)+([/?#]\S*)?$/

function parsePropertyInput(
  property: PropertyDefinition,
  input: string,
  types?: PropertyTypeMap
): unknown {
  const value = input.trim()
  if (!value) return null
  const custom = getPropertyType(property.type, types).parse
  if (custom) return custom(value, property)
  if (property.type === "duration") return parseDuration(value)
  if (property.type === "time") return parsePropertyTime(value)
  if (property.type === "phone") {
    const { defaultCountry } = getPhoneOptions(property)
    const typed = readPhoneInput(value, getPhoneCountry(defaultCountry) ?? null)
    return typed.digits ? toPhoneNumber(typed.country, typed.digits) : undefined
  }
  if (property.type === "url" && bareSite.test(value)) return `https://${value}`
  if (property.type === "color" && /^[\da-f]{3}([\da-f]{3})?$/i.test(value))
    return `#${value}`
  const type = getPropertyTableType(property.type, types)
  if (type === "number") return parseNumber(value)
  if (type === "boolean")
    return value === "true" ? true : value === "false" ? false : undefined
  if (type === "date")
    return Number.isFinite(Date.parse(value)) ? value : undefined
  if (type === "tags") {
    const values = [
      ...new Set(
        value
          .split(",")
          .map((part) => part.trim())
          .filter(Boolean)
      ),
    ]
    return property.options &&
      values.some(
        (entry) => !property.options?.some(({ value }) => value === entry)
      )
      ? undefined
      : values
  }
  if (
    property.options &&
    !property.options.some((option) => option.value === value)
  )
    return undefined
  return value
}

const textRules: Record<
  string,
  {
    pattern: RegExp
    message: "invalidEmail" | "invalidUrl" | "invalidColor"
  }
> = {
  email: { pattern: /^[^\s@]+@[^\s@]+\.[^\s@]+$/, message: "invalidEmail" },
  url: { pattern: /^https?:\/\/\S+$/i, message: "invalidUrl" },
  color: {
    pattern: /^#([\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})$/i,
    message: "invalidColor",
  },
}

/** Why a value can't be kept, or null when it can. */
function validatePropertyValue(
  property: PropertyDefinition,
  value: unknown,
  types?: PropertyTypeMap,
  { labels = PROPERTY_LABELS }: PropertyFormat = {}
): string | null {
  const { name, type } = property
  if (!hasPropertyValue(property, value, types))
    return property.required ? labels.isRequired(name) : null
  if (typeof value === "number") {
    const minimum = readNumberSetting(property, "minimum")
    const maximum = readNumberSetting(property, "maximum")
    if (minimum !== undefined && value < minimum)
      return labels.atLeast(name, minimum)
    if (maximum !== undefined && value > maximum)
      return labels.atMost(name, maximum)
  }
  if (typeof value === "string") {
    const longest = readNumberSetting(property, "maxLength")
    if (longest !== undefined && value.length > longest)
      return labels.tooLong(name, longest)
    const rule = Object.hasOwn(textRules, type) ? textRules[type] : undefined
    if (rule && !rule.pattern.test(value)) return labels[rule.message]
    if (type === "phone") {
      const problem = checkPhoneNumber(value, labels)
      if (problem) return problem
    }
    if (type === "time" && !readPropertyTime(value)) return labels.invalidTime
  }
  if (type === "files") {
    const { maxFiles } = getFileLimits(property)
    if (maxFiles !== undefined && readPropertyFiles(value).length > maxFiles)
      return labels.tooManyFiles(name, maxFiles)
  }
  return getPropertyType(type, types).validate?.(value, property) ?? null
}

/** A value as its type keeps it, before it's checked and saved. */
function normalizePropertyValue(
  source: PropertyDefinition,
  value: unknown,
  previous: unknown,
  types?: PropertyTypeMap
): unknown {
  const property = resolveProperty(source)
  const { normalize } = getPropertyType(property.type, types)
  return normalize ? normalize(value, property, previous) : value
}

const convertiblePropertyTypes = [
  "text",
  "number",
  "money",
  "date",
  "date-time",
  "checkbox",
  "switch",
  "select",
  "multi-select",
  "status",
] as const

type PropertyConversionType = (typeof convertiblePropertyTypes)[number]
type PropertyConversionValue = { recordId: string; value: unknown }
type PropertyConversion = {
  property: PropertyDefinition
  values: PropertyConversionValue[]
  invalidRecordIds: string[]
}
type PropertyConversionControls = {
  getValues: (propertyId: string) => readonly PropertyConversionValue[]
  onConvert: (conversion: PropertyConversion) => void | Promise<void>
}

function previewPropertyConversion(
  source: PropertyDefinition,
  type: PropertyConversionType,
  records: readonly PropertyConversionValue[]
): PropertyConversion {
  const kind = getPropertyTableType(type)
  const isChoice = kind === "status" || kind === "tags"
  const options = new Map(
    isChoice
      ? source.options?.map((option) => [option.value, option])
      : undefined
  )
  const property = { ...source, type, options: undefined, settings: undefined }
  const values: PropertyConversionValue[] = []
  const invalidRecordIds: string[] = []

  for (const { recordId, value } of records) {
    const converted = convertPropertyValue(source, property, value)
    if (converted === undefined || (converted === null && property.required)) {
      invalidRecordIds.push(recordId)
      continue
    }
    if (isChoice && !source.options) {
      for (const option of Array.isArray(converted) ? converted : [converted]) {
        if (typeof option === "string")
          options.set(option, { value: option, label: option })
      }
    }
    if (
      isChoice &&
      source.options &&
      converted !== null &&
      (Array.isArray(converted) ? converted : [converted]).some(
        (option) => !options.has(option)
      )
    ) {
      invalidRecordIds.push(recordId)
      continue
    }
    values.push({ recordId, value: converted })
  }
  return {
    property: {
      ...property,
      options: isChoice ? [...options.values()] : undefined,
    },
    values,
    invalidRecordIds,
  }
}

function convertPropertyValue(
  source: PropertyDefinition,
  target: PropertyDefinition,
  value: unknown
): unknown {
  if (
    value === null ||
    value === undefined ||
    value === "" ||
    (Array.isArray(value) && !value.length)
  )
    return null
  if (source.type === target.type) return value
  const kind = getPropertyTableType(target.type)
  if (kind === "text") return formatPropertyValue(source, value) || undefined
  if (kind === "tags" || kind === "status") {
    const entries = Array.isArray(value) ? value : [value]
    const choices: string[] = []
    for (const entry of entries) {
      if (typeof entry !== "string" || !entry.trim()) return undefined
      choices.push(entry.trim())
    }
    return kind === "tags"
      ? [...new Set(choices)]
      : choices.length === 1
        ? choices[0]
        : undefined
  }
  if (kind === "boolean" && typeof value === "boolean") return value
  if (kind === "number" && typeof value === "number")
    return Number.isFinite(value) ? value : undefined
  if (typeof value !== "string") return undefined
  const normalized = value.trim().toLowerCase()
  if (kind === "boolean") {
    if (normalized === "yes") return true
    if (normalized === "no") return false
    return parsePropertyInput(target, normalized)
  }
  if (kind === "date" && !/^\d{4}-\d{2}-\d{2}(?:$|T)/.test(value.trim()))
    return undefined
  return parsePropertyInput(target, value)
}

/** A value as filters and sorting compare it. */
function toComparable(
  property: PropertyDefinition,
  value: unknown,
  types?: PropertyTypeMap
): unknown {
  if (property.type === "files")
    return readPropertyFiles(value).map(({ name }) => name)
  if (property.type === "progress") {
    // Compared as the percent people read.
    const progress = getPropertyProgress(value)
    return progress && progress.ratio * 100
  }
  if (getPropertyTableType(property.type, types) === "date")
    return toPropertyDate(value)?.start ?? null
  return value
}

/** Whether a filter says enough to leave records out. */
function isPropertyFilterActive(
  filter: PropertyFilter | PropertyFilterGroup,
  properties: ReadonlyMap<string, PropertyDefinition>,
  types?: PropertyTypeMap
): boolean {
  if ("filters" in filter)
    return filter.filters.some((entry) =>
      isPropertyFilterActive(entry, properties, types)
    )
  const property = properties.get(filter.propertyId)
  return (
    !!property && isFilterActive(getPropertyFilterKind(property, types), filter)
  )
}

/**
 * Whether a record passes. A condition with no value yet, or whose property
 * is gone, says nothing: it neither lets a record in nor keeps it out.
 */
function matchesPropertyFilters(
  group: PropertyFilterGroup,
  properties: ReadonlyMap<string, PropertyDefinition>,
  read: (propertyId: string) => unknown,
  types?: PropertyTypeMap,
  /** What relative dates count from. */
  now?: number
): boolean {
  const matches = (filter: PropertyFilter | PropertyFilterGroup) => {
    if ("filters" in filter)
      return matchesPropertyFilters(filter, properties, read, types, now)
    const property = properties.get(filter.propertyId)
    return (
      !!property &&
      matchesFilter(
        getPropertyFilterKind(property, types),
        toComparable(resolveProperty(property), read(filter.propertyId), types),
        filter,
        now
      )
    )
  }
  const active = group.filters.filter((filter) =>
    isPropertyFilterActive(filter, properties, types)
  )
  if (active.length === 0) return true
  return group.match === "all" ? active.every(matches) : active.some(matches)
}

/** A pair of values as their column would sort them. */
function toSortable(
  source: PropertyDefinition,
  left: unknown,
  right: unknown,
  types?: PropertyTypeMap
) {
  const property = resolveProperty(source)
  if (property.type === "progress")
    return {
      left: getPropertyProgress(left)?.ratio,
      right: getPropertyProgress(right)?.ratio,
      column: { type: "progress" as const },
    }
  return {
    left: toComparable(property, left, types),
    right: toComparable(property, right, types),
    column: {
      type: getPropertyTableType(property.type, types),
      options: property.options,
    },
  }
}

/** Orders two values, the smallest first and empty ones before it. */
function comparePropertyValues(
  source: PropertyDefinition,
  left: unknown,
  right: unknown,
  types?: PropertyTypeMap
) {
  const pair = toSortable(source, left, right, types)
  return compareCellValues(pair.left, pair.right, pair.column)
}

/**
 * Orders two values the way a sort does: its direction applied, and empty
 * values at the same end both ways, last unless `emptyValues` says "first".
 */
function comparePropertySort(
  source: PropertyDefinition,
  left: unknown,
  right: unknown,
  direction: PropertySort["direction"],
  {
    emptyValues,
    types,
  }: { emptyValues?: DataTableEmptyValues; types?: PropertyTypeMap } = {}
) {
  const pair = toSortable(source, left, right, types)
  const empty = compareEmptyValues(pair.left, pair.right, emptyValues)
  if (empty !== undefined) return empty
  const order = compareCellValues(pair.left, pair.right, pair.column)
  return direction === "asc" ? order : -order
}

type RecordSortOptions<Item> = {
  sort: readonly PropertySort[]
  properties: ReadonlyMap<string, PropertyDefinition>
  getValue: (item: Item, propertyId: string) => unknown
  types?: PropertyTypeMap
  /** Which end empty values go to, whichever way a property sorts. */
  emptyValues?: DataTableEmptyValues
}

/**
 * Orders two records by the first sort that tells them apart. One by a
 * property that is gone says nothing.
 */
function compareRecords<Item>(
  left: Item,
  right: Item,
  { sort, properties, getValue, types, emptyValues }: RecordSortOptions<Item>
) {
  for (const { propertyId, direction } of sort) {
    const property = properties.get(propertyId)
    if (!property) continue
    const order = comparePropertySort(
      property,
      getValue(left, propertyId),
      getValue(right, propertyId),
      direction,
      { emptyValues, types }
    )
    if (order) return order
  }
  return 0
}

export {
  comparePropertySort,
  comparePropertyValues,
  compareRecords,
  convertiblePropertyTypes,
  formatDuration,
  formatPropertyDate,
  formatPropertyClock,
  formatPropertyDateValue,
  formatPropertyLink,
  formatPropertyNumber,
  formatPropertyValue,
  getChoiceGroups,
  getCoverProperty,
  getFileKind,
  getFileLimits,
  getFileLink,
  getFileSources,
  getNumberControl,
  getNumberRatio,
  getOptionFilter,
  getPropertyCover,
  getPropertyDefaults,
  getPropertyFilterKind,
  getPhoneOptions,
  getPropertyGlyph,
  clampPropertyLabelWidth,
  getPropertyLink,
  getPropertyProgress,
  getPropertyTableType,
  getPropertyValueOptions,
  hasPropertyValue,
  isChoiceProperty,
  isImageFile,
  isMoneyProperty,
  isMultiProperty,
  isPropertyFilterActive,
  isPropertyOverdue,
  isPropertyShown,
  matchesPropertyFilters,
  normalizePropertyValue,
  parseDuration,
  parsePropertyDay,
  parsePropertyInput,
  parsePropertyTime,
  previewPropertyConversion,
  PROPERTY_LABEL_WIDTH,
  readPropertyFiles,
  readPropertyKeys,
  readPropertyTime,
  splitFileName,
  stepPropertyLabelWidth,
  suggestPropertyType,
  toComparable,
  toggleOptionFilter,
  togglePropertyOption,
  toPropertyDate,
  toPropertyDay,
  validatePropertyValue,
  type PropertyConversion,
  type PropertyConversionControls,
  type PropertyDateValue,
  type PropertyFile,
  type PropertyFileKind,
  type PropertyFilter,
  type PropertyFilterGroup,
  type PropertyGlyph,
  type PropertySort,
}
export {
  getPropertyTypeName,
  propertyTypes,
  type PropertyDefinition,
  type PropertyOption,
  type PropertyOptionGroup,
  type PropertyType,
} from "./property-types"
