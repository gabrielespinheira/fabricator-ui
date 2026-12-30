// Handing the workspace over, and deleting it. Both outcomes live in the
// screen, so they stay when the section closes.
import * as React from "react"
import { View } from "react-native"

import { NEXT_OWNERS } from "@/registry/bases/__base__/blocks/settings-01/lib/settings-data"
import { isNameConfirmed } from "@/registry/bases/__base__/blocks/settings-01/lib/settings-model"
import {
  notifySaved,
  SettingsButton,
  SettingsConfirm,
  SettingsSelect,
} from "@/registry/native/blocks/settings-01/components/settings-controls"
import {
  SettingsRow,
  SettingsSection,
} from "@/registry/native/blocks/settings-01/components/settings-section"
import { Field } from "@/registry/native/ui/field"
import { Input } from "@/registry/native/ui/input"
import { Label } from "@/registry/native/ui/label"
import { Text } from "@/registry/native/ui/text"

/** Handing the workspace over, and deleting it. */
export function SettingsDangerCard({
  name,
  nextOwner,
  onNextOwnerChange,
  isDeleting,
  onDelete,
}: {
  name: string
  /** Who was asked to take over, until they accept. */
  nextOwner: string | null
  onNextOwnerChange: (owner: string | null) => void
  isDeleting: boolean
  onDelete: () => void
}) {
  const [isTransferOpen, setTransferOpen] = React.useState(false)
  const [isDeleteOpen, setDeleteOpen] = React.useState(false)

  return (
    <SettingsSection title="Danger zone" description="Only owners see this.">
      {nextOwner ? (
        <SettingsRow
          title="Transfer ownership"
          description={`Waiting for ${nextOwner} to accept. You stay the owner until then.`}
          isInline
        >
          <SettingsButton
            variant="outline"
            onPress={() => onNextOwnerChange(null)}
          >
            Withdraw
          </SettingsButton>
        </SettingsRow>
      ) : (
        <SettingsRow
          title="Transfer ownership"
          description="Hand billing and the workspace to someone else."
          isInline
        >
          <SettingsButton
            variant="outline"
            onPress={() => setTransferOpen(true)}
          >
            Transfer…
          </SettingsButton>
        </SettingsRow>
      )}
      <SettingsRow
        title="Delete workspace"
        description={
          isDeleting
            ? "Scheduled for December 24."
            : "8 people, 248 customers and 1,204 files."
        }
        isInline
      >
        <SettingsButton
          variant="destructive"
          isDisabled={isDeleting}
          onPress={() => setDeleteOpen(true)}
        >
          Delete…
        </SettingsButton>
      </SettingsRow>
      <TransferDialog
        name={name}
        open={isTransferOpen}
        onOpenChange={setTransferOpen}
        onTransfer={(owner) => {
          onNextOwnerChange(owner)
          notifySaved(`${owner} was asked to take over`, () =>
            onNextOwnerChange(null)
          )
        }}
      />
      <DeleteDialog
        name={name}
        open={isDeleteOpen}
        onOpenChange={setDeleteOpen}
        onDelete={onDelete}
      />
    </SettingsSection>
  )
}

function TransferDialog({
  name,
  open,
  onOpenChange,
  onTransfer,
}: {
  name: string
  open: boolean
  onOpenChange: (open: boolean) => void
  onTransfer: (owner: string) => void
}) {
  const [ownerId, setOwnerId] = React.useState(NEXT_OWNERS[0]?.value ?? "")
  const owner = NEXT_OWNERS.find(({ value }) => value === ownerId)?.label ?? ""
  const firstName = owner.split(" ")[0] ?? owner

  return (
    <SettingsConfirm
      open={open}
      onOpenChange={onOpenChange}
      title={`Transfer ${name}?`}
      description={`${firstName} gets billing and can delete the workspace. You become an Admin once ${firstName} accepts.`}
      cancelLabel="Keep ownership"
      confirmLabel={`Ask ${firstName}`}
      onConfirm={() => onTransfer(owner)}
    >
      <Field>
        <Label>New owner</Label>
        <SettingsSelect
          label="New owner"
          value={ownerId}
          options={NEXT_OWNERS}
          onValueChange={setOwnerId}
        />
      </Field>
    </SettingsConfirm>
  )
}

function DeleteDialog({
  name,
  open,
  onOpenChange,
  onDelete,
}: {
  name: string
  open: boolean
  onOpenChange: (open: boolean) => void
  onDelete: () => void
}) {
  const [typed, setTyped] = React.useState("")

  return (
    <SettingsConfirm
      open={open}
      onOpenChange={(next) => {
        setTyped("")
        onOpenChange(next)
      }}
      title={`Delete ${name}?`}
      description="8 people lose access now. 248 customers, 36 projects and 1,204 files are erased on December 24, and can't be recovered after that."
      cancelLabel="Keep workspace"
      confirmLabel="Delete workspace"
      isDestructive
      isConfirmDisabled={!isNameConfirmed(typed, name)}
      onConfirm={onDelete}
    >
      <Field>
        <View accessible accessibilityLabel={`Type ${name} to confirm`}>
          <Text weight="medium">
            Type <Text weight="semibold">{name}</Text> to confirm
          </Text>
        </View>
        <Input
          accessibilityLabel={`Type ${name} to confirm`}
          value={typed}
          onChangeText={setTyped}
          autoComplete="off"
          autoCapitalize="none"
          autoCorrect={false}
          spellCheck={false}
        />
      </Field>
    </SettingsConfirm>
  )
}
