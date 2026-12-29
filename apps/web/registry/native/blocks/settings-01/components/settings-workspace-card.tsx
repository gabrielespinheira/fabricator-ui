// The workspace's logo, name and web address. The name and the address keep
// their text above the layout (in the screen), so leaving the section or
// turning the device keeps an unsaved edit. The website reverts one with
// Escape; a touch keyboard has none, so an edit offers Discard instead.
import * as React from "react"
import {
  CircleAlertIcon,
  CircleCheckIcon,
  TrashIcon,
} from "@fabricator-ui/icons-react-native"
import { cn } from "cn"
import { Pressable, View } from "react-native"
import { useCSSVariable } from "uniwind"

import {
  type AddressState,
  canSaveAddress,
  lookUpAddress,
  toAddress,
} from "@/registry/bases/__base__/blocks/settings-01/lib/settings-address-model"
import {
  ADDRESS_ENDING,
  TAKEN_ADDRESSES,
} from "@/registry/bases/__base__/blocks/settings-01/lib/settings-data"
import {
  canSaveName,
  isTextDirty,
} from "@/registry/bases/__base__/blocks/settings-01/lib/settings-model"
import {
  SettingsButton,
  SettingsSuggestion,
} from "@/registry/native/blocks/settings-01/components/settings-controls"
import {
  getMarkLabel,
  SETTINGS_MARKS,
  SettingsLogo,
} from "@/registry/native/blocks/settings-01/components/settings-logo"
import {
  SettingsSection,
  SettingsTitle,
  useKeepInView,
} from "@/registry/native/blocks/settings-01/components/settings-section"
import type {
  SaveSetting,
  SaveStatus,
} from "@/registry/native/blocks/settings-01/hooks/use-workspace-settings"
import { parseNumber } from "@/registry/native/lib/motion-tokens"
import { useAppShell } from "@/registry/native/ui/app-shell"
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
} from "@/registry/native/ui/field"
import { Input } from "@/registry/native/ui/input"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  InputGroupText,
} from "@/registry/native/ui/input-group"
import {
  Popover,
  PopoverContent,
  PopoverDescription,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
} from "@/registry/native/ui/popover"
import { Spinner } from "@/registry/native/ui/spinner"
import { Text, TextStyle } from "@/registry/native/ui/text"

const CHECK_TIME = 500

export type WorkspaceDrafts = {
  name: string
  address: string
}

/** The workspace's logo, name and web address. */
export function SettingsWorkspaceCard({
  name,
  address,
  logo,
  color,
  drafts,
  onDraftsChange,
  statuses,
  onSave,
}: {
  name: string
  address: string
  logo: string | null
  color: string
  drafts: WorkspaceDrafts
  onDraftsChange: (drafts: Partial<WorkspaceDrafts>) => void
  statuses: { logo?: SaveStatus; name?: SaveStatus; address?: SaveStatus }
  onSave: SaveSetting
}) {
  return (
    <SettingsSection
      title="Workspace"
      description="How members and customers recognize you."
    >
      <LogoRow
        name={name}
        logo={logo}
        color={color}
        status={statuses.logo}
        onChange={(next) =>
          void onSave("logo", next, {
            undo: next ? "Logo changed" : "Logo removed",
          })
        }
      />
      <NameForm
        saved={name}
        text={drafts.name}
        onTextChange={(next) => onDraftsChange({ name: next })}
        status={statuses.name}
        onSave={(next) => onSave("name", next)}
      />
      <AddressForm
        saved={address}
        text={drafts.address}
        onTextChange={(next) => onDraftsChange({ address: next })}
        status={statuses.address}
        onSave={(next) => onSave("address", next)}
      />
    </SettingsSection>
  )
}

function LogoRow({
  name,
  logo,
  color,
  status,
  onChange,
}: {
  name: string
  logo: string | null
  color: string
  status?: SaveStatus
  onChange: (logo: string | null) => void
}) {
  const [isPicking, setPicking] = React.useState(false)
  const isPhone = useAppShell().size === "phone"
  // A mark fills half its tile.
  const [tile, pickerTile] = useCSSVariable(["--density-48", "--density-40"])
  const markLabel = getMarkLabel(logo)

  return (
    <Field orientation="horizontal" className="items-center">
      <SettingsLogo
        name={name}
        logo={logo}
        color={color}
        size={parseNumber(tile, 48) / 2}
        className="size-(--density-48) shrink-0"
      />
      <FieldContent>
        <SettingsTitle title="Logo" status={status} />
        <FieldDescription>
          {markLabel
            ? `The ${markLabel} mark.`
            : "A sample mark, or your initial."}
        </FieldDescription>
      </FieldContent>
      <View className="shrink-0 flex-row items-center gap-(--density-4)">
        {/* A phone's row has no room for the word beside Replace. */}
        {logo && isPhone ? (
          <SettingsButton
            variant="ghost"
            size="icon"
            accessibilityLabel="Remove logo"
            onPress={() => onChange(null)}
          >
            <TrashIcon />
          </SettingsButton>
        ) : null}
        {logo && !isPhone ? (
          <SettingsButton variant="ghost" onPress={() => onChange(null)}>
            Remove
          </SettingsButton>
        ) : null}
        <Popover open={isPicking} onOpenChange={setPicking}>
          <PopoverTrigger
            render={
              <SettingsButton
                variant="outline"
                accessibilityLabel={logo ? "Replace logo" : "Choose a logo"}
              />
            }
          >
            {logo ? "Replace" : "Choose"}
          </PopoverTrigger>
          <PopoverContent align="end" className="max-w-full">
            <PopoverHeader>
              <PopoverTitle>Sample marks</PopoverTitle>
              <PopoverDescription>
                Drawn on your brand color.
              </PopoverDescription>
            </PopoverHeader>
            <View
              role="radiogroup"
              accessibilityLabel="Logo"
              className="flex-row flex-wrap gap-(--density-8)"
            >
              {SETTINGS_MARKS.map((mark) => {
                const isSelected = mark.id === logo
                return (
                  <Pressable
                    key={mark.id}
                    role="radio"
                    aria-checked={isSelected}
                    accessibilityLabel={mark.label}
                    onPress={() => {
                      setPicking(false)
                      onChange(mark.id)
                    }}
                    className={cn(
                      "rounded-(--radius-surface) border-2 p-(--density-2) active:opacity-70",
                      isSelected ? "border-primary-mark" : "border-transparent"
                    )}
                  >
                    <SettingsLogo
                      name={name}
                      logo={mark.id}
                      color={color}
                      size={parseNumber(pickerTile, 40) / 2}
                      className="size-(--density-40)"
                    />
                  </Pressable>
                )
              })}
            </View>
          </PopoverContent>
        </Popover>
      </View>
    </Field>
  )
}

/** Discard beside a field's message while its text differs from the saved. */
function FieldHelp({
  isDirty,
  onDiscard,
  children,
}: {
  isDirty: boolean
  onDiscard: () => void
  children: React.ReactNode
}) {
  return (
    <View className="flex-row items-start gap-(--density-12)">
      <View className="min-w-0 flex-1">{children}</View>
      {isDirty ? (
        <SettingsSuggestion onPress={onDiscard}>Discard</SettingsSuggestion>
      ) : null}
    </View>
  )
}

function NameForm({
  saved,
  text,
  onTextChange,
  status,
  onSave,
}: {
  saved: string
  text: string
  onTextChange: (text: string) => void
  status?: SaveStatus
  onSave: (name: string) => Promise<boolean>
}) {
  const [hasFailed, setFailed] = React.useState(false)
  const isBlank = text.trim() === ""
  const isDirty = isTextDirty(text, saved)
  const canSave = canSaveName(text, saved)
  const { ref, keep } = useKeepInView()
  const message = isBlank ? "blank" : hasFailed ? "failed" : "help"
  React.useEffect(() => {
    if (message !== "help") keep()
  }, [message, keep])

  const submit = async () => {
    if (!canSave) return
    setFailed(false)
    setFailed(!(await onSave(text.trim())))
  }

  return (
    <Field ref={ref} data-invalid={isBlank || hasFailed}>
      <SettingsTitle title="Name" status={status} />
      <View className="flex-row items-center gap-(--density-8)">
        <Input
          accessibilityLabel="Name"
          value={text}
          onChangeText={(next) => {
            onTextChange(next)
            setFailed(false)
          }}
          textContentType="organizationName"
          onFocus={keep}
          returnKeyType="done"
          onSubmitEditing={() => void submit()}
          maxLength={60}
          aria-invalid={isBlank || hasFailed}
          className="min-w-0 flex-1"
        />
        <SettingsButton
          variant={isDirty && !isBlank ? "default" : "outline"}
          isDisabled={!canSave}
          isPending={status === "saving"}
          accessibilityLabel="Save name"
          onPress={() => void submit()}
        >
          Save
        </SettingsButton>
      </View>
      <FieldHelp
        isDirty={isDirty || isBlank}
        onDiscard={() => {
          onTextChange(saved)
          setFailed(false)
        }}
      >
        {isBlank ? (
          <FieldError>Give the workspace a name.</FieldError>
        ) : hasFailed ? (
          <FieldError>
            The name wasn&apos;t saved. Your text is still here.
          </FieldError>
        ) : (
          <FieldDescription>
            On invitations, invoices and the sign-in page.
          </FieldDescription>
        )}
      </FieldHelp>
    </Field>
  )
}

function AddressForm({
  saved,
  text,
  onTextChange,
  status,
  onSave,
}: {
  saved: string
  text: string
  onTextChange: (text: string) => void
  status?: SaveStatus
  onSave: (address: string) => Promise<boolean>
}) {
  const [hasFailed, setFailed] = React.useState(false)
  const state = useAddressState(text, saved)
  const isInvalid =
    hasFailed || ["empty", "invalid", "taken"].includes(state.kind)
  const { ref, keep } = useKeepInView()
  React.useEffect(() => {
    if (state.kind !== "current" && state.kind !== "checking") keep()
  }, [state.kind, keep])

  const change = (next: string) => {
    onTextChange(toAddress(next))
    setFailed(false)
  }

  const submit = async () => {
    if (!canSaveAddress(state)) return
    setFailed(false)
    setFailed(!(await onSave(text)))
  }

  return (
    <Field ref={ref} data-invalid={isInvalid}>
      <SettingsTitle title="Web address" status={status} />
      <View className="flex-row items-center gap-(--density-8)">
        <InputGroup className="min-w-0 flex-1">
          <InputGroupInput
            type="url"
            accessibilityLabel="Web address"
            accessibilityHint={ADDRESS_ENDING}
            value={text}
            onChangeText={change}
            onFocus={keep}
            autoComplete="off"
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="done"
            onSubmitEditing={() => void submit()}
            aria-invalid={isInvalid}
          />
          <InputGroupAddon align="inline-end">
            <AddressIcon state={state} />
            <InputGroupText>{ADDRESS_ENDING}</InputGroupText>
          </InputGroupAddon>
        </InputGroup>
        <SettingsButton
          variant={canSaveAddress(state) ? "default" : "outline"}
          isDisabled={!canSaveAddress(state)}
          isPending={status === "saving"}
          accessibilityLabel="Save web address"
          onPress={() => void submit()}
        >
          Save
        </SettingsButton>
      </View>
      <View accessibilityLiveRegion="polite">
        <FieldHelp isDirty={text !== saved} onDiscard={() => change(saved)}>
          {hasFailed ? (
            <FieldError>
              The address wasn&apos;t saved. Your text is still here.
            </FieldError>
          ) : (
            <AddressHelp address={text} state={state} onPick={change} />
          )}
        </FieldHelp>
      </View>
    </Field>
  )
}

function AddressIcon({ state }: { state: AddressState }) {
  const size = parseNumber(useCSSVariable("--density-icon-16"), 16)
  if (state.kind === "checking") return <Spinner size={size} aria-label="" />
  if (state.kind === "available")
    return (
      <TextStyle className="text-success-mark">
        <CircleCheckIcon size={size} aria-hidden />
      </TextStyle>
    )
  if (state.kind === "taken")
    return (
      <TextStyle className="text-destructive-mark">
        <CircleAlertIcon size={size} aria-hidden />
      </TextStyle>
    )
  return null
}

function AddressHelp({
  address,
  state,
  onPick,
}: {
  address: string
  state: AddressState
  onPick: (address: string) => void
}) {
  switch (state.kind) {
    case "current":
      return <FieldDescription>Where people sign in.</FieldDescription>
    case "checking":
      return <FieldDescription>Checking {address}</FieldDescription>
    case "empty":
      return <FieldError>Type an address, or discard to keep yours.</FieldError>
    case "invalid":
      return <FieldError>{state.reason}</FieldError>
    case "available":
      return (
        <FieldDescription>
          {address} is free. Old links keep working for 90 days.
        </FieldDescription>
      )
    case "taken":
      return (
        <FieldError>
          <View className="flex-row flex-wrap items-center gap-x-(--density-6)">
            <Text>{address} is taken. Try</Text>
            {state.suggestions.map((suggestion) => (
              <SettingsSuggestion
                key={suggestion}
                onPress={() => onPick(suggestion)}
              >
                {suggestion}
              </SettingsSuggestion>
            ))}
          </View>
        </FieldError>
      )
  }
}

// The answer for what is typed, once the person pauses.
function useAddressState(text: string, saved: string): AddressState {
  const [checked, setChecked] = React.useState(saved)
  const answer = lookUpAddress(text, { current: saved, taken: TAKEN_ADDRESSES })
  const needsServer = answer.kind === "available" || answer.kind === "taken"

  React.useEffect(() => {
    if (!needsServer) return
    const timer = setTimeout(() => setChecked(text), CHECK_TIME)
    return () => clearTimeout(timer)
  }, [needsServer, text])

  return needsServer && checked !== text ? { kind: "checking" } : answer
}
