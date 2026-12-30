import { CheckIcon } from "@fabricator-ui/icons-react-native"
import { View } from "react-native"

import {
  ONBOARDING_COLLEAGUES,
  ONBOARDING_OWNER,
} from "@/registry/bases/__base__/blocks/onboarding-01/lib/onboarding-data"
import {
  addEmails,
  getInviteProblem,
  getInviteProblems,
  type OnboardingAnswers,
  settleInvite,
  toggleValue,
} from "@/registry/bases/__base__/blocks/onboarding-01/lib/onboarding-model"
import { OnboardingAvatar } from "@/registry/native/blocks/onboarding-01/components/onboarding-avatar"
import { OnboardingEmailsField } from "@/registry/native/blocks/onboarding-01/components/onboarding-controls"
import { Button } from "@/registry/native/ui/button"
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
  FieldTitle,
} from "@/registry/native/ui/field"
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemMedia,
  ItemTitle,
} from "@/registry/native/ui/item"

const HINT = "Paste a list. Invitations go out when you create the workspace."

/** People from the domain to add with one press, and a box for the rest. */
export function OnboardingStepInvite({
  answers,
  draft,
  onDraftChange,
  onChange,
}: {
  answers: OnboardingAnswers
  /** Typed and not added yet; Continue adds it as well. */
  draft: string
  onDraftChange: (draft: string) => void
  onChange: (answers: OnboardingAnswers) => void
}) {
  const { invites } = answers
  const setInvites = (next: string[]) => onChange({ ...answers, invites: next })
  const problems = getInviteProblems(invites, ONBOARDING_OWNER.email)

  return (
    <FieldGroup>
      <Field>
        <FieldLabel>Emails</FieldLabel>
        <OnboardingEmailsField
          label="Emails"
          hint={HINT}
          values={invites}
          draft={draft}
          isInvalid={(email) =>
            getInviteProblem(email, ONBOARDING_OWNER.email) !== undefined
          }
          onValuesChange={setInvites}
          onDraftChange={onDraftChange}
          onAdd={(text) => {
            if (text.trim() === "") return
            setInvites(addEmails(invites, text))
            onDraftChange("")
          }}
        />
        <FieldDescription>{HINT}</FieldDescription>
      </Field>
      {problems.length > 0 ? (
        <ItemGroup accessibilityLiveRegion="polite">
          {problems.map((problem) => (
            <Item key={problem.email} role="listitem" variant="muted" size="sm">
              <ItemContent>
                <ItemTitle>{problem.email}</ItemTitle>
                <ItemDescription className="text-foreground/70">
                  {problem.message}
                </ItemDescription>
              </ItemContent>
              <ItemActions>
                <Button
                  variant="outline"
                  size="sm"
                  accessibilityLabel={`${problem.suggestion ? "Fix" : "Remove"} ${problem.email}`}
                  onPress={() => setInvites(settleInvite(invites, problem))}
                >
                  {problem.suggestion ? "Fix" : "Remove"}
                </Button>
              </ItemActions>
            </Item>
          ))}
        </ItemGroup>
      ) : null}
      <View className="gap-(--density-8)">
        <FieldTitle>At acme.com</FieldTitle>
        <View className="-mx-(--density-12)">
          <ItemGroup className="gap-0">
            {ONBOARDING_COLLEAGUES.map((person) => {
              const isInvited = invites.includes(person.email)
              return (
                <Item key={person.email} role="listitem" size="sm">
                  <ItemMedia>
                    <OnboardingAvatar person={person} size="default" />
                  </ItemMedia>
                  <ItemContent>
                    <ItemTitle>{person.name}</ItemTitle>
                    <ItemDescription>{person.email}</ItemDescription>
                  </ItemContent>
                  <ItemActions>
                    <Button
                      variant={isInvited ? "secondary" : "outline"}
                      size="sm"
                      className="w-24"
                      aria-pressed={isInvited}
                      accessibilityLabel={`${isInvited ? "Added" : "Add"} ${person.name}`}
                      onPress={() =>
                        setInvites(toggleValue(invites, person.email))
                      }
                    >
                      {isInvited ? (
                        <CheckIcon data-icon="inline-start" />
                      ) : null}
                      {isInvited ? "Added" : "Add"}
                    </Button>
                  </ItemActions>
                </Item>
              )
            })}
          </ItemGroup>
        </View>
      </View>
    </FieldGroup>
  )
}
