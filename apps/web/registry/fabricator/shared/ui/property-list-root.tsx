"use client"

// What a list of properties stands on: its controller, words and files for
// everything inside, and what couldn't be saved. The rows and their editors
// are in property-list, so a manager alone doesn't bring them.
import * as React from "react"

import {
  type GetFileSource,
  PropertyFilesProvider,
} from "@/registry/bases/__base__/hooks/use-property-files"
import { usePropertyFormat } from "@/registry/bases/__base__/hooks/use-property-format"
import {
  type PropertyListController,
  PropertyListProvider,
  type PropertyNotice,
  usePropertyList,
  usePropertyListContext,
  type UsePropertyListOptions,
} from "@/registry/bases/__base__/hooks/use-property-list"
import { LocaleProvider, translate } from "@/registry/bases/__base__/lib/locale"
import { PROPERTY_LABELS } from "@/registry/bases/__base__/lib/property-labels"
import type { PropertyDefinition } from "@/registry/bases/__base__/lib/property-types"
import { Button } from "@/registry/bases/__base__/ui/button"
import type { PropertyEditorProps } from "@/registry/bases/__base__/ui/property-editor"

/** How a row shows its value and edits it. */
type PropertyFieldOptions = {
  /** Makes an option from typed text and returns its value. */
  onOptionCreate?: PropertyEditorProps["onOptionCreate"]
  /** Stores files and returns how to reach them. */
  onFilesAdd?: PropertyEditorProps["onFilesAdd"]
  /** The app's own rules: why a value can't be kept. */
  validate?: PropertyEditorProps["validate"]
  renderValue?: (
    property: PropertyDefinition,
    value: unknown
  ) => React.ReactNode
  renderEditor?: (
    property: PropertyDefinition,
    value: unknown,
    onChange: (value: unknown) => void
  ) => React.ReactNode
  /** Whether a label opens its property's settings. It still drags without. */
  settings?: boolean
  /** A property's settings in parts of your choice, for `PropertySettings`. */
  renderSettings?: (property: PropertyDefinition) => React.ReactNode
}

const PropertyFieldContext = React.createContext<PropertyFieldOptions>({})

type PropertyListOwn = Omit<UsePropertyListOptions, "showsHidden">

type PropertyListRootProps = PropertyFieldOptions & {
  /** The link and picture of a file the app keeps under its own reference. */
  getFileSource?: GetFileSource
  children?: React.ReactNode
} & (
    | ({ list?: undefined } & UsePropertyListOptions)
    /** A list from `usePropertyList`, for what's outside the root. */
    | ({ list: PropertyListController } & {
        [Key in keyof UsePropertyListOptions]?: undefined
      })
  )

/** Holds a list of properties and everything people can do to it. */
function PropertyListRoot(props: PropertyListRootProps) {
  return props.list ? (
    <PropertyListScope {...props} list={props.list} />
  ) : (
    <OwnPropertyListRoot {...props} />
  )
}

function OwnPropertyListRoot(
  props: Extract<PropertyListRootProps, { list?: undefined }>
) {
  const list = usePropertyList(props)
  return (
    <PropertyListScope
      {...props}
      list={list}
      words={props.labels}
      locale={props.locale}
    />
  )
}

function PropertyListScope({
  list,
  words,
  locale,
  getFileSource,
  onOptionCreate,
  onFilesAdd,
  validate,
  renderValue,
  renderEditor,
  settings,
  renderSettings,
  children,
}: PropertyFieldOptions & {
  list: PropertyListController
  words?: UsePropertyListOptions["labels"]
  locale?: string
  getFileSource?: GetFileSource
  children?: React.ReactNode
}) {
  const field = React.useMemo(
    () => ({
      onOptionCreate,
      onFilesAdd,
      validate,
      renderValue,
      renderEditor,
      settings,
      renderSettings,
    }),
    [
      onFilesAdd,
      onOptionCreate,
      renderEditor,
      renderSettings,
      renderValue,
      settings,
      validate,
    ]
  )
  const content = (
    <PropertyListProvider list={list}>
      <PropertyFieldContext value={field}>{children}</PropertyFieldContext>
    </PropertyListProvider>
  )
  const located =
    words || locale ? (
      <LocaleProvider
        locale={locale}
        labels={words && [translate(PROPERTY_LABELS, words)]}
      >
        {content}
      </LocaleProvider>
    ) : (
      content
    )
  return getFileSource ? (
    <PropertyFilesProvider getFileSource={getFileSource}>
      {located}
    </PropertyFilesProvider>
  ) : (
    located
  )
}

/** What couldn't be saved, each until someone retries or dismisses it. */
function PropertyListMessages({
  children,
}: {
  /** Draws a message your way. */
  children?: (notice: PropertyNotice, dismiss: () => void) => React.ReactNode
}) {
  const { notices, dismissNotice } = usePropertyListContext()
  const { labels } = usePropertyFormat()
  return notices.map((notice) => {
    const dismiss = () => dismissNotice(notice.id)
    const { action, id, message } = notice
    if (children)
      return (
        <React.Fragment key={id}>{children(notice, dismiss)}</React.Fragment>
      )
    return (
      <p
        key={id}
        role="alert"
        data-slot="properties-message"
        className="cn-properties-error cn-properties-upload-error flex min-w-0 items-center"
      >
        <span className="min-w-0 flex-1">{message}</span>
        {action && (
          <Button
            size="xs"
            variant="ghost"
            onClick={() => {
              dismiss()
              action.run()
            }}
          >
            {action.label}
          </Button>
        )}
        <Button size="xs" variant="ghost" onClick={dismiss}>
          {labels.dismiss}
        </Button>
      </p>
    )
  })
}

export {
  PropertyFieldContext,
  PropertyListMessages,
  PropertyListRoot,
  type PropertyFieldOptions,
  type PropertyListOwn,
  type PropertyListRootProps,
}
