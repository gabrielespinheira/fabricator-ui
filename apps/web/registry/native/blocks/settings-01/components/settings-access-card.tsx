// Who gets in, and what they need to sign in. The domain being typed is kept
// above the layout (in the screen), as the other drafts are.
import * as React from "react"

import {
  PEOPLE_COUNT,
  SEATS,
  WITHOUT_TWO_FACTOR,
} from "@/registry/bases/__base__/blocks/settings-01/lib/settings-data"
import {
  addDomains,
  type JoinPolicy,
} from "@/registry/bases/__base__/blocks/settings-01/lib/settings-model"
import {
  SettingsDomains,
  SettingsRadio,
  SettingsRadioGroup,
  SettingsSwitch,
} from "@/registry/native/blocks/settings-01/components/settings-controls"
import {
  SettingsRow,
  SettingsSection,
  SettingsTitle,
  useKeepInView,
} from "@/registry/native/blocks/settings-01/components/settings-section"
import type {
  SaveSetting,
  SaveStatus,
} from "@/registry/native/blocks/settings-01/hooks/use-workspace-settings"
import { Avatar, AvatarGroup } from "@/registry/native/ui/avatar"
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldLabel,
  FieldTitle,
} from "@/registry/native/ui/field"

const POLICIES: { value: JoinPolicy; title: string; consequence: string }[] = [
  {
    value: "invite",
    title: "Only people you invite",
    consequence: "Admins send each invitation. 2 are waiting now.",
  },
  {
    value: "link",
    title: "Anyone with the invite link",
    consequence: "They join as a Viewer, until someone resets the link.",
  },
  {
    value: "domain",
    title: "Anyone at your company",
    consequence: `They join as a Member without asking. ${SEATS.total - SEATS.used} of ${SEATS.total} seats are free.`,
  },
]

function isJoinPolicy(value: string): value is JoinPolicy {
  return POLICIES.some((policy) => policy.value === value)
}

/** Who gets in, and what they need to sign in. */
export function SettingsAccessCard({
  joinPolicy,
  domains,
  domainDraft,
  onDomainDraftChange,
  requiresTwoFactor,
  statuses,
  onSave,
}: {
  joinPolicy: JoinPolicy
  domains: string[]
  domainDraft: string
  onDomainDraftChange: (draft: string) => void
  requiresTwoFactor: boolean
  statuses: {
    joinPolicy?: SaveStatus
    domains?: SaveStatus
    requiresTwoFactor?: SaveStatus
  }
  onSave: SaveSetting
}) {
  return (
    <SettingsSection
      title="Access"
      description="Who can join, and how they sign in."
    >
      <Field>
        <SettingsTitle title="Who can join" status={statuses.joinPolicy} />
        <SettingsRadioGroup
          label="Who can join"
          value={joinPolicy}
          onValueChange={(next) => {
            if (isJoinPolicy(next)) {
              void onSave("joinPolicy", next, { undo: "Who can join changed" })
            }
          }}
        >
          {POLICIES.map((policy) => (
            <FieldLabel key={policy.value} className="self-stretch">
              <Field orientation="horizontal">
                <FieldContent>
                  <FieldTitle>{policy.title}</FieldTitle>
                  <FieldDescription>{policy.consequence}</FieldDescription>
                </FieldContent>
                <SettingsRadio label={policy.title} value={policy.value} />
              </Field>
            </FieldLabel>
          ))}
        </SettingsRadioGroup>
      </Field>
      {joinPolicy === "domain" ? (
        <DomainsField
          domains={domains}
          draft={domainDraft}
          onDraftChange={onDomainDraftChange}
          status={statuses.domains}
          onChange={(next, message) =>
            void onSave("domains", next, { undo: message })
          }
        />
      ) : null}
      <TwoFactorRow
        isRequired={requiresTwoFactor}
        status={statuses.requiresTwoFactor}
        onChange={(next) =>
          void onSave("requiresTwoFactor", next, {
            undo: next
              ? "Two-factor is required from December 1"
              : "Two-factor is optional",
          })
        }
      />
    </SettingsSection>
  )
}

function DomainsField({
  domains,
  draft,
  onDraftChange,
  status,
  onChange,
}: {
  domains: string[]
  draft: string
  onDraftChange: (draft: string) => void
  status?: SaveStatus
  onChange: (domains: string[], message: string) => void
}) {
  const [error, setError] = React.useState<string | null>(null)
  const { ref, keep } = useKeepInView()
  React.useEffect(() => {
    if (error) keep()
  }, [error, keep])

  const add = (text: string) => {
    if (!text.trim()) return
    const result = addDomains(domains, text)
    setError(result.error)
    onDraftChange(result.error ? text.trim() : "")
    const added = result.domains.slice(domains.length)
    if (added.length > 0) {
      onChange(
        result.domains,
        added.length === 1
          ? `${added[0]} added`
          : `${added.length} domains added`
      )
    }
  }

  return (
    <Field ref={ref} data-invalid={error !== null}>
      <SettingsTitle title="Sign-in domains" status={status} />
      <SettingsDomains
        label="Sign-in domains"
        value={domains}
        draft={draft}
        isInvalid={error !== null}
        onValueChange={(next) => {
          const removed = domains.find((domain) => !next.includes(domain))
          if (removed) onChange(next, `${removed} removed`)
        }}
        onDraftChange={(next) => {
          onDraftChange(next)
          setError(null)
        }}
        onAdd={add}
        onFocus={keep}
      />
      {error ? (
        <FieldError>{error}</FieldError>
      ) : domains.length === 0 ? (
        <FieldDescription>
          With no domain, nobody can join by themselves.
        </FieldDescription>
      ) : (
        <FieldDescription>
          Type a domain and press Add, or paste several.
        </FieldDescription>
      )}
    </Field>
  )
}

function TwoFactorRow({
  isRequired,
  status,
  onChange,
}: {
  isRequired: boolean
  status?: SaveStatus
  onChange: (isRequired: boolean) => void
}) {
  const count = WITHOUT_TWO_FACTOR.length
  return (
    <SettingsRow
      title="Require two-factor"
      description={
        isRequired
          ? `${count} of ${PEOPLE_COUNT} people have until December 1 to set it up. After that they can't sign in.`
          : `${count} of ${PEOPLE_COUNT} people don't have it yet.`
      }
      status={status}
      isInline
    >
      <AvatarGroup
        accessibilityLabel={`Without two-factor: ${WITHOUT_TWO_FACTOR.map(({ name }) => name).join(", ")}`}
      >
        {WITHOUT_TWO_FACTOR.map((person) => (
          // Keyed on the photo: the native Avatar keeps a loaded state
          // across a change of src.
          <Avatar
            key={`${person.id}:${person.photo ?? ""}`}
            size="sm"
            src={person.photo}
            alt={person.name}
            tooltip={person.name}
          />
        ))}
      </AvatarGroup>
      <SettingsSwitch
        label="Require two-factor"
        checked={isRequired}
        onCheckedChange={onChange}
      />
    </SettingsRow>
  )
}
