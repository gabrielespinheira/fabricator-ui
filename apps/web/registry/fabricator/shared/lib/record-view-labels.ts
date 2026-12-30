// The words of a Record View. An app changes any of them for everything below
// its root, `translate(RECORD_VIEW_LABELS, { close: "Fechar" })`, or on one
// view with `labels`.

type RecordViewLabels = {
  // The header
  copyLink: string
  /** For a moment, once the link is copied. */
  linkCopied: string
  openIn: string
  side: string
  center: string
  page: string
  close: string
  readOnly: string
  /** The side panel's edge, which drags. */
  panelWidth: string

  // The title
  /** Names its field. */
  title: string
  /** In the field, and the dialog's name, while a record has no title. */
  titlePlaceholder: string
  savingTitle: string
  titleFailed: string
  retry: string
  discard: string

  // The states
  loading: string
  missing: string
  missingHint: string
  failed: string
  failedHint: string
}

const RECORD_VIEW_LABELS: RecordViewLabels = {
  copyLink: "Copy link",
  linkCopied: "Link copied",
  openIn: "Open record in",
  side: "Side panel",
  center: "Center peek",
  page: "Full page",
  close: "Close record",
  readOnly: "Read only",
  panelWidth: "Panel width",

  title: "Title",
  titlePlaceholder: "Untitled",
  savingTitle: "Saving the title",
  titleFailed: "Couldn’t save the title",
  retry: "Try again",
  discard: "Discard",

  loading: "Loading record",
  missing: "This record isn’t here",
  missingHint: "It may have been deleted, or you may not have access to it.",
  failed: "Couldn’t load this record",
  failedHint: "Check your connection and try again.",
}

export { RECORD_VIEW_LABELS, type RecordViewLabels }
