import * as React from "react"
import { Keyboard, type TextInput } from "react-native"

import { type MailReplyDraft } from "@/registry/bases/__base__/blocks/mail-01/lib/mail-model"
import {
  MailAttachMenu,
  MailIconButton,
  MailMenuButton,
} from "@/registry/native/blocks/mail-01/components/mail-controls"
import { MailFileList } from "@/registry/native/blocks/mail-01/components/mail-file-list"
import { mailIcons } from "@/registry/native/blocks/mail-01/components/mail-icons"
import {
  checkMailFiles,
  fromDraftFiles,
  type MailFile,
  toDraftFiles,
} from "@/registry/native/blocks/mail-01/lib/mail-sample-files"
import { FieldError } from "@/registry/native/ui/field"
import { FileUpload } from "@/registry/native/ui/file-upload"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupTextarea,
} from "@/registry/native/ui/input-group"
import { Text } from "@/registry/native/ui/text"

/**
 * The answer, ready at the foot of the thread: one line that grows into a
 * message once it has the focus or a draft. The draft is the thread's, kept
 * by the screen, so going back to the list or turning the device keeps it.
 */
export function MailReplyBox({
  inputRef,
  recipient,
  replyAllCount,
  recipients,
  draft,
  onDraftChange,
  onSend,
  onForward,
}: {
  inputRef: React.RefObject<React.ComponentRef<typeof TextInput> | null>
  /** Who a plain reply goes to: "Maya". */
  recipient: string
  /** How many people a reply to everyone reaches. */
  replyAllCount: number
  /** Everyone this reply goes to: "Maya Chen, Lucas Ferreira". */
  recipients: string
  draft: MailReplyDraft
  onDraftChange: (draft: MailReplyDraft | null) => void
  /** Resolves to what went wrong, or to nothing. */
  onSend: (draft: MailReplyDraft) => Promise<string | undefined>
  onForward: () => void
}) {
  const [isActive, setActive] = React.useState(false)
  // Picking a file takes the keyboard away; the reply stays open meanwhile,
  // as the website's does while focus stays inside it.
  const isPicking = React.useRef(false)
  const [isSending, setSending] = React.useState(false)
  const [error, setError] = React.useState<string>()
  const { body, mode } = draft
  const files = fromDraftFiles(draft.files)
  const hasContent = body !== "" || files.length > 0
  const isOpen = isActive || hasContent || isSending
  const canReplyAll = replyAllCount > 1

  const update = (patch: Partial<Omit<MailReplyDraft, "files">>) => {
    setError(undefined)
    onDraftChange({ ...draft, ...patch })
  }

  const setFiles = (next: readonly MailFile[]) => {
    setError(undefined)
    onDraftChange({ ...draft, files: toDraftFiles(next) })
  }

  const attach = (file: MailFile) => {
    if (files.some(({ uri }) => uri === file.uri)) return
    const { accepted, error: problem } = checkMailFiles([file])
    if (problem) {
      setError(problem)
      return
    }
    setFiles([...files, ...accepted])
  }

  const setMode = (next: MailReplyDraft["mode"]) => {
    update({ mode: next })
    setActive(true)
    inputRef.current?.focus()
  }

  const submit = async () => {
    if (isSending) return
    if (!body.trim() && files.length === 0) {
      setError("Write a message or attach a file.")
      inputRef.current?.focus()
      return
    }
    setSending(true)
    const problem = await onSend({ ...draft, body: body.trim() })
    setSending(false)
    setError(problem)
    if (!problem) {
      setActive(false)
      Keyboard.dismiss()
    }
  }

  return (
    <FileUpload
      multiple
      value={files}
      onValueChange={setFiles}
      accessibilityLabel={
        mode === "replyAll" ? "Reply all" : `Reply to ${recipient}`
      }
      className="min-w-0 flex-1 gap-(--density-6)"
    >
      <InputGroup className="bg-card">
        {isOpen ? (
          <InputGroupAddon
            align="block-start"
            className="flex-wrap gap-x-(--density-8) gap-y-(--density-4)"
          >
            <Text variant="sm" numberOfLines={1} className="min-w-0 flex-1">
              To {recipients}
            </Text>
            {canReplyAll ? (
              <InputGroupButton
                size="sm"
                onPress={() =>
                  setMode(mode === "replyAll" ? "reply" : "replyAll")
                }
              >
                {mode === "replyAll" ? (
                  <mailIcons.reply />
                ) : (
                  <mailIcons.replyAll />
                )}
                {mode === "replyAll"
                  ? `Reply to ${recipient} only`
                  : "Reply all"}
              </InputGroupButton>
            ) : null}
            <InputGroupButton size="sm" onPress={onForward}>
              <mailIcons.forward />
              Forward
            </InputGroupButton>
          </InputGroupAddon>
        ) : null}
        <InputGroupTextarea
          ref={inputRef}
          accessibilityLabel={
            mode === "replyAll" ? "Reply to everyone" : `Reply to ${recipient}`
          }
          placeholder={
            mode === "replyAll"
              ? "Reply to everyone…"
              : `Reply to ${recipient}…`
          }
          value={body}
          onChangeText={(text) => update({ body: text })}
          onFocus={() => setActive(true)}
          // Leaving an empty reply folds it back to its line.
          onBlur={() => {
            if (!isPicking.current) setActive(false)
          }}
          editable={!isSending}
          aria-invalid={error ? true : undefined}
          className={isOpen ? "min-h-24" : undefined}
        />
        {isOpen && files.length > 0 ? (
          <InputGroupAddon align="block-end">
            <MailFileList files={files} />
          </InputGroupAddon>
        ) : null}
        {isOpen ? (
          <InputGroupAddon align="block-end" className="gap-(--density-4)">
            <MailAttachMenu
              onPick={attach}
              onPickingChange={(next) => {
                isPicking.current = next
                // Back from the menu with the keyboard gone: that's leaving,
                // as a blur would be. A picked file keeps the reply open.
                if (!next && !inputRef.current?.isFocused()) setActive(false)
              }}
              trigger={
                <InputGroupButton
                  size="icon-sm"
                  accessibilityLabel="Attach files"
                  disabled={isSending}
                >
                  <mailIcons.attach />
                </InputGroupButton>
              }
            />
            {hasContent && !isSending ? (
              <MailIconButton
                label="Discard reply"
                onPress={() => {
                  setError(undefined)
                  onDraftChange(null)
                }}
              >
                <mailIcons.trash />
              </MailIconButton>
            ) : null}
            <InputGroupButton
              variant="default"
              size="sm"
              loading={isSending}
              onPress={() => void submit()}
              className="ms-auto"
            >
              Send
            </InputGroupButton>
          </InputGroupAddon>
        ) : (
          <InputGroupAddon align="inline-end" className="gap-0">
            <MailMenuButton
              label="Reply options"
              icon={mailIcons.more}
              groups={[
                {
                  id: "reply-options",
                  entries: [
                    ...(canReplyAll
                      ? [
                          {
                            id: "reply-all",
                            label: "Reply all",
                            icon: mailIcons.replyAll,
                            onSelect: () => setMode("replyAll"),
                          },
                        ]
                      : []),
                    {
                      id: "forward",
                      label: "Forward",
                      icon: mailIcons.forward,
                      onSelect: onForward,
                    },
                  ],
                },
              ]}
            />
          </InputGroupAddon>
        )}
      </InputGroup>
      {error ? <FieldError>{error}</FieldError> : null}
    </FileUpload>
  )
}
