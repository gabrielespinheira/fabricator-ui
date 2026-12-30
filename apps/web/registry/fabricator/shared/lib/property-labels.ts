import { describeFileRules, formatFileSize } from "./file-upload-model"

// The words Properties, a card, a table and a record share: one set, so
// `translate(PROPERTY_LABELS, { empty: "Vazio" })` reaches all of them.

/** What a files property takes, as `fileRules` says it. */
type PropertyFileRules = {
  accept?: string
  maxSize?: number
  maxFiles?: number
  multiple?: boolean
}

type PropertyLabels = {
  /** A row with no value. */
  empty: string
  clear: string
  cancel: string
  back: string
  retry: string
  dismiss: string
  yes: string
  no: string
  on: string
  off: string
  none: string
  overdue: string

  // Dates and durations
  today: string
  tomorrow: string
  yesterday: string
  time(name: string): string
  endTime(name: string): string
  duration(hours: number, minutes: number): string

  // The list
  labelWidth: string
  settings: string
  settingsOf(name: string): string
  moveHint(name: string): string
  moved(name: string, place: number, count: number): string
  added(name: string): string
  updated(name: string): string
  duplicated(name: string): string
  deleted(name: string): string
  moreProperties(count: number): string
  properties: string
  manage: string
  edit(name: string): string
  show(name: string): string
  showOnCards: string
  hideOnCards: string

  // A new property
  addProperty: string
  propertyName: string
  suggested: string
  customTypes: string

  // A property's settings
  type: string
  options: string
  icon: string
  iconOf(name: string): string
  description: string
  addDescription: string
  visibility: string
  alwaysShow: string
  hideWhenEmpty: string
  alwaysHide: string
  showOnCard: string
  defaultValue: string
  required: string
  move: string
  moveUp: string
  moveDown: string
  duplicate: string
  /** The name of a copy. */
  copyOf(name: string): string
  deleteProperty: string
  delete: string
  deleteQuestion(name: string): string
  changeType: string
  typesConvert(count: number): string
  typesFail(failed: number, count: number, type: string): string

  // Options
  editOptions: string
  addOption: string
  newOption(property: string): string
  colorOf(option: string): string
  labelOf(option: string): string
  moreFor(option: string): string
  group: string
  archive: string
  restore: string
  deleteOption: string
  todo: string
  inProgress: string
  complete: string
  done: string
  other: string

  // Pickers and fields
  search: string
  searchIn(name: string): string
  noResults: string
  create(text: string): string
  country: string
  countryIs(country: string): string
  searchCountries: string
  anotherCountry: string
  open(name: string): string
  call(name: string): string
  linkFailed: string
  increase(name: string): string
  decrease(name: string): string

  // Files
  files: string
  images: string
  addFiles(noun: string): string
  addFilesTo(noun: string, name: string): string
  dropFiles(noun: string): string
  uploadFiles(noun: string): string
  browse: string
  link: string
  linkToFile: string
  image: string
  drawing: string
  video: string
  audio: string
  file: string
  cover: string
  openOriginal: string
  useAsCover: string
  moveBack: string
  moveForward: string
  remove: string
  uploading(file: string): string
  didNotUpload(file: string): string
  tryAgain: string
  wrongType(file: string): string
  tooLarge(file: string): string
  tooMany(file: string): string
  fileRules(rules: PropertyFileRules): string
  fileSize(bytes: number): string

  // What went wrong
  invalid(name: string): string
  isRequired(name: string): string
  atLeast(name: string, minimum: number): string
  atMost(name: string, maximum: number): string
  tooLong(name: string, longest: number): string
  tooManyFiles(name: string, count: number): string
  invalidEmail: string
  invalidUrl: string
  invalidColor: string
  invalidPhone: string
  phoneLength(country: string, min: number, max: number): string
  invalidTime: string
  saveFailed: string
  changeFailed: string
  uploadFailed: string
  typeFailed: string

  /**
   * The built-in types, their settings and choices, by id with our English:
   * `typeName: (id, name) => names[id] ?? name`. An app's own type says its
   * own.
   */
  typeName(id: string, name: string): string
  typeDescription(id: string, description: string): string
  typeGroup(id: string, name: string): string
  settingName(id: string, name: string): string
  settingChoice(setting: string, id: string, name: string): string
  settingHint(setting: string, hint: string): string
  colorName(id: string, name: string): string
  iconName(id: string): string
}

const PROPERTY_LABELS: PropertyLabels = {
  empty: "Empty",
  clear: "Clear",
  cancel: "Cancel",
  back: "Back",
  retry: "Retry",
  dismiss: "Dismiss",
  yes: "Yes",
  no: "No",
  on: "On",
  off: "Off",
  none: "None",
  overdue: "overdue",

  today: "Today",
  tomorrow: "Tomorrow",
  yesterday: "Yesterday",
  time: (name) => `${name} time`,
  endTime: (name) => `${name} end time`,
  duration: (hours, minutes) =>
    hours === 0
      ? `${minutes}m`
      : minutes === 0
        ? `${hours}h`
        : `${hours}h ${minutes}m`,

  labelWidth: "Label width",
  settings: "settings",
  settingsOf: (name) => `${name} settings`,
  moveHint: (name) => `Move ${name} with Alt, Shift and the arrow keys`,
  moved: (name, place, count) => `${name} is ${place} of ${count}`,
  added: (name) => `${name} added`,
  updated: (name) => `${name} updated`,
  duplicated: (name) => `${name} duplicated`,
  deleted: (name) => `${name} deleted`,
  moreProperties: (count) =>
    `${count} more ${count === 1 ? "property" : "properties"}`,
  properties: "Properties",
  manage: "Manage properties",
  edit: (name) => `Edit ${name}`,
  show: (name) => `Show ${name}`,
  showOnCards: "Show on cards",
  hideOnCards: "Hide on cards",

  addProperty: "Add a property",
  propertyName: "Property name",
  suggested: "Suggested",
  customTypes: "Custom",

  type: "Type",
  options: "Options",
  icon: "Icon",
  iconOf: (name) => `Icon of ${name}`,
  description: "Property description",
  addDescription: "Add a description",
  visibility: "Visibility",
  alwaysShow: "Always show",
  hideWhenEmpty: "Hide when empty",
  alwaysHide: "Always hide",
  showOnCard: "Show on card",
  defaultValue: "Default",
  required: "Required",
  move: "Move",
  moveUp: "Move up",
  moveDown: "Move down",
  duplicate: "Duplicate",
  copyOf: (name) => `${name} copy`,
  deleteProperty: "Delete property",
  delete: "Delete",
  deleteQuestion: (name) =>
    `“${name}” and its values go from every record. This can’t be undone.`,
  changeType: "Change type",
  typesConvert: (count) => `All ${count} values convert.`,
  typesFail: (failed, count, type) =>
    `${failed} of ${count} values can’t become ${type.toLowerCase()}. Fix them first.`,

  editOptions: "Edit options",
  addOption: "Add an option",
  newOption: (property) => `New option for ${property}`,
  colorOf: (option) => `Color of ${option}`,
  labelOf: (option) => `Label of ${option}`,
  moreFor: (option) => `More for ${option}`,
  group: "Group",
  archive: "Archive",
  restore: "Restore",
  deleteOption: "Delete option",
  todo: "To do",
  inProgress: "In progress",
  complete: "Complete",
  done: "Done",
  other: "Other",

  search: "Search…",
  searchIn: (name) => `Search ${name.toLowerCase()}…`,
  noResults: "No results.",
  create: (text) => `Create “${text}”`,
  country: "Country",
  countryIs: (country) => `Country: ${country}`,
  searchCountries: "Search countries…",
  anotherCountry: "Another country",
  open: (name) => `Open ${name.toLowerCase()}`,
  call: (name) => `Call ${name.toLowerCase()}`,
  linkFailed: "Couldn’t open this link.",
  increase: (name) => `Increase ${name}`,
  decrease: (name) => `Decrease ${name}`,

  files: "files",
  images: "images",
  addFiles: (noun) => `Add ${noun}`,
  addFilesTo: (noun, name) => `Add ${noun} to ${name}`,
  dropFiles: (noun) => `Drop ${noun} or`,
  uploadFiles: (noun) => `Upload ${noun}`,
  browse: "browse",
  link: "Link",
  linkToFile: "Link to a file",
  image: "Image",
  drawing: "SVG",
  video: "Video",
  audio: "Audio",
  file: "File",
  cover: "Cover",
  openOriginal: "Open original",
  useAsCover: "Use as cover",
  moveBack: "Move back",
  moveForward: "Move forward",
  remove: "Remove",
  uploading: (file) => `Uploading ${file}`,
  didNotUpload: (file) => `${file} didn’t upload`,
  tryAgain: "Try again",
  wrongType: (file) => `${file} isn’t a type this property accepts.`,
  tooLarge: (file) => `${file} is too large.`,
  tooMany: (file) => `${file} is one too many.`,
  fileRules: describeFileRules,
  fileSize: formatFileSize,

  invalid: (name) => `Enter a valid ${name.toLowerCase()}.`,
  isRequired: (name) => `${name} is required.`,
  atLeast: (name, minimum) => `${name} is ${minimum} at least.`,
  atMost: (name, maximum) => `${name} is ${maximum} at most.`,
  tooLong: (name, longest) => `${name} takes ${longest} characters at most.`,
  tooManyFiles: (name, count) =>
    `${name} takes ${count} ${count === 1 ? "file" : "files"}.`,
  invalidEmail: "Enter an email address.",
  invalidUrl: "Enter a web address.",
  invalidColor: "Enter a hex color.",
  invalidPhone: "Enter a phone number.",
  phoneLength: (country, min, max) =>
    `A ${country} number has ${min === max ? min : `${min} to ${max}`} digits.`,
  invalidTime: "Enter a time.",
  saveFailed: "Couldn’t save this.",
  changeFailed: "Couldn’t save the property.",
  uploadFailed: "The upload failed.",
  typeFailed: "Could not change the property type.",

  typeName: (_id, name) => name,
  typeDescription: (_id, description) => description,
  typeGroup: (_id, name) => name,
  settingName: (_id, name) => name,
  settingChoice: (_setting, _id, name) => name,
  settingHint: (_setting, hint) => hint,
  colorName: (_id, name) => name,
  iconName: (id) => id.replaceAll("-", " "),
}

/** How a value is written: whose numbers and dates, and in which words. */
type PropertyFormat = {
  /** A BCP 47 tag; `en-US` when unset. */
  locale?: string
  labels?: PropertyLabels
}

export { PROPERTY_LABELS, type PropertyFormat, type PropertyLabels }
