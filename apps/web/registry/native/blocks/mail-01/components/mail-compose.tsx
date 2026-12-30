// A new message: who it goes to, what it's about, the text and its files.
// Closing it keeps what was written, so nothing is lost and nothing asks.
//
// What's being written lives here, above the overlay, so a phone turning into
// a tablet (a sheet becoming a dialog) keeps it. The message is written in
// the Editor where it can edit, which is iOS; Android's Editor only shows its
// Markdown for now, so there the message is a plain text area.
import * as React from "react"
import { Platform, ScrollView, View } from "react-native"

import {
  getComposeErrors,
  type MailComposeErrors,
  type MailContact,
  type MailDraft,
  splitQuote,
  toMailMarkdown,
} from "@/registry/bases/__base__/blocks/mail-01/lib/mail-model"
import {
  MailAttachMenu,
  MailComposeOverlay,
  MailRecipientPicker,
} from "@/registry/native/blocks/mail-01/components/mail-controls"
import { MailFileList } from "@/registry/native/blocks/mail-01/components/mail-file-list"
import { mailIcons } from "@/registry/native/blocks/mail-01/components/mail-icons"
import {
  checkMailFiles,
  type MailFile,
} from "@/registry/native/blocks/mail-01/lib/mail-sample-files"
import { SheetSurfaceScrollView } from "@/registry/native/lib/sheet-surface"
import { Alert, AlertTitle } from "@/registry/native/ui/alert"
import { useAppShell } from "@/registry/native/ui/app-shell"
import { Button } from "@/registry/native/ui/button"
import {
  Editor,
  EditorContent,
  EditorToolbar,
  EditorToolbarButton,
  EditorToolbarGroup,
} from "@/registry/native/ui/editor"
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldTitle,
} from "@/registry/native/ui/field"
import { FileUpload } from "@/registry/native/ui/file-upload"
import { Input } from "@/registry/native/ui/input"
import { Markdown } from "@/registry/native/ui/markdown"
import { Text, TextStyle } from "@/registry/native/ui/text"
import { Textarea } from "@/registry/native/ui/textarea"

const FORMATS = [
  ["bold", "italic"],
  ["bulleted", "numbered", "quote"],
]

const CAN_EDIT_RICH_TEXT = Platform.OS === "ios"

/** A message being written, and the files going with it. */
export type MailComposeValue = { draft: MailDraft; files: MailFile[] }

/**
 * The overlay's body: a sheet's scroll view on a phone, a plain one in a
 * dialog. It renders in the overlay's portal, outside the App Shell, so it
 * takes the size from the compose rather than reading the shell.
 */
function ComposeScroll({
  isPhone,
  children,
}: {
  isPhone: boolean
  children: React.ReactNode
}) {
  const props = { keyboardShouldPersistTaps: "handled" as const, children }
  // A sheet's header sits close above it, so its fields keep the website's
  // gap; at its foot a file's shadow needs room, or the scroll view cuts it.
  return isPhone ? (
    <SheetSurfaceScrollView
      {...props}
      className="px-(--density-16)"
      contentContainerClassName="pt-(--density-12) pb-(--density-4)"
    />
  ) : (
    <ScrollView
      {...props}
      className="shrink"
      contentContainerClassName="pb-(--density-4)"
    />
  )
}

export function MailCompose({
  open,
  title,
  from,
  initial,
  contacts,
  onSend,
  onDiscard,
  onClose,
}: {
  open: boolean
  title: string
  from: string
  initial: MailComposeValue
  contacts: MailContact[]
  /** Resolves to what went wrong, or to nothing. */
  onSend: (value: MailComposeValue) => Promise<string | undefined>
  onDiscard: (value: MailComposeValue) => void
  onClose: (value: MailComposeValue) => void
}) {
  const { size } = useAppShell()
  const isPhone = size === "phone"
  const [draft, setDraft] = React.useState(initial.draft)
  const [files, setFiles] = React.useState(initial.files)
  const [errors, setErrors] = React.useState<MailComposeErrors>({})
  const [problem, setProblem] = React.useState<string>()
  const [isSending, setSending] = React.useState(false)

  const update = (patch: Partial<MailDraft>) => {
    setDraft((current) => ({ ...current, ...patch }))
    setErrors({})
    setProblem(undefined)
  }

  const changeFiles = (next: MailFile[]) => {
    setFiles(next)
    setErrors({})
    setProblem(undefined)
  }

  const attach = (file: MailFile) => {
    if (files.some(({ uri }) => uri === file.uri)) return
    const { accepted, error } = checkMailFiles([file])
    if (error) {
      setProblem(error)
      return
    }
    changeFiles([...files, ...accepted])
  }

  const submit = async () => {
    if (isSending) return
    const nextErrors = getComposeErrors(draft, { fileCount: files.length })
    setErrors(nextErrors)
    if (nextErrors.to || nextErrors.body) return
    setSending(true)
    const nextProblem = await onSend({
      draft: { ...draft, subject: draft.subject.trim() },
      files,
    })
    setSending(false)
    setProblem(nextProblem)
  }

  return (
    <MailComposeOverlay
      open={open}
      onOpenChange={(isOpen) => {
        if (!isOpen && !isSending) onClose({ draft, files })
      }}
      title={title}
      description={`From ${from}`}
    >
      <FileUpload
        multiple
        value={files}
        onValueChange={changeFiles}
        disabled={isSending}
        className="min-h-0 shrink gap-(--density-16)"
      >
        <ComposeScroll isPhone={isPhone}>
          <FieldGroup>
            {problem ? (
              <Alert variant="error">
                <mailIcons.alert />
                <AlertTitle>{problem}</AlertTitle>
              </Alert>
            ) : null}
            <Field data-invalid={errors.to ? true : undefined}>
              <FieldLabel>To</FieldLabel>
              <MailRecipientPicker
                contacts={contacts}
                value={draft.toIds}
                onValueChange={(toIds) => update({ toIds })}
                isInvalid={Boolean(errors.to)}
              />
              {errors.to ? <FieldError>{errors.to}</FieldError> : null}
            </Field>
            <Field>
              <FieldLabel>Subject</FieldLabel>
              <Input
                value={draft.subject}
                autoComplete="off"
                editable={!isSending}
                onChangeText={(subject) => update({ subject })}
              />
            </Field>
            <Field data-invalid={errors.body ? true : undefined}>
              <FieldTitle>Message</FieldTitle>
              {CAN_EDIT_RICH_TEXT ? (
                <Editor
                  // Read once, when it mounts: a sheet turning into a dialog
                  // mounts it again with what was written.
                  defaultValue={draft.body}
                  onValueChange={(body) => update({ body })}
                  readOnly={isSending}
                  className={
                    errors.body ? "border-destructive-mark/50" : undefined
                  }
                >
                  <EditorToolbar>
                    {FORMATS.map((group) => (
                      <EditorToolbarGroup key={group.join()}>
                        {group.map((command) => (
                          <EditorToolbarButton
                            key={command}
                            command={command}
                          />
                        ))}
                      </EditorToolbarGroup>
                    ))}
                  </EditorToolbar>
                  <EditorContent
                    // A phone writes at its body size, as the website does.
                    size={isPhone ? "default" : "sm"}
                    accessibilityLabel="Message"
                    className="min-h-32"
                  />
                </Editor>
              ) : (
                <Textarea
                  accessibilityLabel="Message"
                  value={draft.body}
                  editable={!isSending}
                  aria-invalid={errors.body ? true : undefined}
                  onChangeText={(body) => update({ body })}
                  className="min-h-32"
                />
              )}
              {errors.body ? <FieldError>{errors.body}</FieldError> : null}
            </Field>
            {draft.quote ? (
              <View className="gap-(--density-8)">
                <View
                  accessible
                  accessibilityLabel="Forwarded message"
                  className="rounded-(--radius-control) bg-hover px-(--density-12) py-(--density-10)"
                >
                  <Markdown size="sm" className="opacity-70">
                    {toMailMarkdown(splitQuote(draft.quote).quote ?? "")}
                  </Markdown>
                </View>
                {draft.attachments && draft.attachments.length > 0 ? (
                  <TextStyle className="text-muted-foreground">
                    <View className="flex-row items-start gap-(--density-6)">
                      <mailIcons.attach />
                      <Text
                        variant="sm"
                        tone="muted"
                        className="min-w-0 shrink"
                      >
                        With{" "}
                        {draft.attachments.map(({ name }) => name).join(", ")}
                      </Text>
                    </View>
                  </TextStyle>
                ) : null}
              </View>
            ) : null}
            {files.length > 0 ? <MailFileList files={files} /> : null}
          </FieldGroup>
        </ComposeScroll>
        <View
          className={
            isPhone
              ? "shrink-0 flex-row items-center gap-(--density-8) px-(--density-16)"
              : "shrink-0 flex-row items-center gap-(--density-8)"
          }
        >
          <MailAttachMenu
            onPick={attach}
            className="-ms-(--density-12)"
            trigger={
              <Button variant="ghost" disabled={isSending}>
                <mailIcons.attach />
                Attach files
              </Button>
            }
          />
          <Button
            variant="ghost"
            disabled={isSending}
            className="ms-auto"
            onPress={() => onDiscard({ draft, files })}
          >
            Discard
          </Button>
          <Button loading={isSending} onPress={() => void submit()}>
            Send
          </Button>
        </View>
      </FileUpload>
    </MailComposeOverlay>
  )
}
