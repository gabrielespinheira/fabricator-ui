// A new owner goes from sign-up to a useful workspace in under two minutes,
// mostly by choosing: one question a screen, a review, and the workspace. The
// signature is the workspace itself, redrawn by every answer: beside the
// question on a tablet, and under the short ones on a phone.
//
// Answers outlive the screen. Pass `draft` and `onDraftChange` to keep them in
// your own storage, and mount your Toaster once, beside the app's portal host.
import * as React from "react"
import {
  AccessibilityInfo,
  BackHandler,
  Keyboard,
  useWindowDimensions,
  View,
} from "react-native"
import {
  KeyboardAvoidingView,
  useKeyboardState,
} from "react-native-keyboard-controller"

import { useOnboardingFlow } from "@/registry/bases/__base__/blocks/onboarding-01/hooks/use-onboarding-flow"
import {
  getContinueLabel,
  getStepCopy,
} from "@/registry/bases/__base__/blocks/onboarding-01/lib/onboarding-copy"
import { ONBOARDING_OWNER } from "@/registry/bases/__base__/blocks/onboarding-01/lib/onboarding-data"
import {
  addEmails,
  getStepPosition,
  type OnboardingQuestion,
} from "@/registry/bases/__base__/blocks/onboarding-01/lib/onboarding-model"
import { notifyOnboarding } from "@/registry/native/blocks/onboarding-01/components/onboarding-controls"
import { OnboardingArrival } from "@/registry/native/blocks/onboarding-01/components/onboarding-motion"
import { OnboardingPreview } from "@/registry/native/blocks/onboarding-01/components/onboarding-preview"
import { OnboardingScroll } from "@/registry/native/blocks/onboarding-01/components/onboarding-scroll"
import { OnboardingStepConnect } from "@/registry/native/blocks/onboarding-01/components/onboarding-step-connect"
import { OnboardingStepInvite } from "@/registry/native/blocks/onboarding-01/components/onboarding-step-invite"
import { OnboardingStepReady } from "@/registry/native/blocks/onboarding-01/components/onboarding-step-ready"
import { OnboardingStepReview } from "@/registry/native/blocks/onboarding-01/components/onboarding-step-review"
import { OnboardingStepTeam } from "@/registry/native/blocks/onboarding-01/components/onboarding-step-team"
import { OnboardingStepUse } from "@/registry/native/blocks/onboarding-01/components/onboarding-step-use"
import { OnboardingStepWorkspace } from "@/registry/native/blocks/onboarding-01/components/onboarding-step-workspace"
import { OnboardingTopBar } from "@/registry/native/blocks/onboarding-01/components/onboarding-top-bar"
import {
  type OnboardingDraftProps,
  useOnboarding,
} from "@/registry/native/blocks/onboarding-01/hooks/use-onboarding"
import { Button } from "@/registry/native/ui/button"
import { FieldError } from "@/registry/native/ui/field"
import type { Input } from "@/registry/native/ui/input"
import { Text } from "@/registry/native/ui/text"

// The website's breakpoints: the preview moves beside the question, then the
// question keeps one width.
const BESIDE = 768
const WIDE = 1024
const COLUMN = 448

const SLIDE = 16

type InputRef = React.ComponentRef<typeof Input>

export function Onboarding01({
  draft,
  onDraftChange,
  onBack,
  onDone,
}: OnboardingDraftProps & {
  /** Save and exit leaves here; the answers are kept. */
  onBack?: () => void
  /** The workspace exists: open it. Leaves through `onBack` by default. */
  onDone?: () => void
}) {
  const { width, height } = useWindowDimensions()
  const isBeside = width >= BESIDE
  const { answers, step, isBackward, setAnswers, goNext, goBack, forget } =
    useOnboarding(ONBOARDING_OWNER.email, { draft, onDraftChange })
  const [emails, setEmails] = React.useState("")
  const nameRef = React.useRef<InputRef>(null)
  const addressRef = React.useRef<InputRef>(null)
  const isKeyboardVisible = useKeyboardState((state) => state.isVisible)
  const flow = useOnboardingFlow({
    email: ONBOARDING_OWNER.email,
    answers,
    step,
    setAnswers,
    goNext,
    goBack,
    onBlocked: () => {
      if (step !== "workspace") return
      const field = answers.name.trim() === "" ? nameRef : addressRef
      field.current?.focus()
    },
  })
  const { title, lead } = getStepCopy(step, answers)
  useAndroidBack(flow.canGoBack, flow.goBack)
  useAnnouncedTitle(title)

  const submit = () => {
    Keyboard.dismiss()
    if (flow.question !== "invite" || emails.trim() === "") {
      flow.submit()
      return
    }
    // An address still in the field counts, as leaving the field adds it.
    const invites = addEmails(answers.invites, emails)
    setEmails("")
    setAnswers({ invites })
    flow.submit({ ...answers, invites })
  }

  const finish = onDone ?? onBack
  const start = () => {
    if (!finish) return
    forget()
    finish()
  }

  const renderQuestion = (question: OnboardingQuestion, label: string) => {
    const props = { answers, onChange: setAnswers }
    switch (question) {
      case "use":
        return <OnboardingStepUse label={label} {...props} />
      case "team":
        return <OnboardingStepTeam {...props} />
      case "workspace":
        return (
          <OnboardingStepWorkspace
            hasTried={flow.hasTried}
            nameRef={nameRef}
            addressRef={addressRef}
            {...props}
          />
        )
      case "connect":
        return (
          <OnboardingStepConnect
            answers={answers}
            getState={flow.sources.getState}
            onToggle={flow.sources.toggle}
          />
        )
      case "invite":
        return (
          <OnboardingStepInvite
            draft={emails}
            onDraftChange={setEmails}
            {...props}
          />
        )
    }
  }

  const footer = flow.isReady ? null : (
    <View
      className={
        isBeside
          ? "flex-row items-center gap-(--density-8) px-(--density-gap-40) pt-(--density-12) pb-(--density-gap-40)"
          : isKeyboardVisible
            ? "flex-row items-center gap-(--density-8) px-(--density-16) pt-(--density-12) pb-(--density-12)"
            : "pb-safe-or-4 flex-row items-center gap-(--density-8) px-(--density-16) pt-(--density-12)"
      }
    >
      {flow.canGoBack ? (
        <Button
          variant="ghost"
          className="relative -start-4"
          onPress={flow.goBack}
        >
          Back
        </Button>
      ) : null}
      <View className="ms-auto flex-row items-center gap-(--density-8)">
        {flow.canSkip ? (
          <Button
            variant="ghost"
            onPress={() => {
              setEmails("")
              flow.advance()
            }}
          >
            Skip for now
          </Button>
        ) : null}
        <Button loading={flow.isCreating} onPress={submit}>
          {getContinueLabel({ isReview: flow.isReview, editing: flow.editing })}
        </Button>
      </View>
    </View>
  )

  const question = (
    <KeyboardAvoidingView
      behavior="padding"
      automaticOffset
      style={
        isBeside
          ? { width: width >= WIDE ? COLUMN : Math.min(COLUMN, width / 2) }
          : { flex: 1 }
      }
    >
      <OnboardingScroll page={step} contentContainerClassName="grow">
        <OnboardingArrival
          key={step}
          from={isBackward ? -SLIDE : SLIDE}
          pointerEvents={flow.isCreating ? "none" : "auto"}
          className="gap-(--density-gap-32) px-(--density-16) pt-(--density-gap-24) pb-(--density-gap-24) md:px-(--density-gap-40)"
          // The website's clamp(1.5rem, 10svh, 6rem).
          style={
            isBeside
              ? { paddingTop: Math.min(96, Math.max(24, height * 0.1)) }
              : undefined
          }
        >
          <View className="gap-(--density-4)">
            <Text
              variant="h1"
              // Two even lines rather than one word alone on the second.
              lineBreakStrategyIOS="push-out"
              textBreakStrategy="balanced"
            >
              {title}
            </Text>
            <Text tone="muted">{lead}</Text>
          </View>
          <View>
            {flow.isReview ? (
              <OnboardingStepReview
                answers={answers}
                editing={flow.editing}
                onEditingChange={flow.setEditing}
                renderQuestion={renderQuestion}
              />
            ) : null}
            {flow.isReady ? (
              <OnboardingStepReady answers={answers} onStart={start} />
            ) : null}
            {step !== "review" && step !== "ready"
              ? renderQuestion(step, title)
              : null}
            {flow.problem ? (
              <FieldError className="pt-(--density-12)">
                {flow.problem}
              </FieldError>
            ) : null}
          </View>
        </OnboardingArrival>
        {!isBeside && flow.hasPeek ? (
          <OnboardingPreview
            isCompact
            answers={answers}
            className="mx-(--density-16) max-h-80 min-h-48 flex-1"
          />
        ) : null}
        {isBeside ? footer : null}
      </OnboardingScroll>
      {isBeside ? null : footer}
    </KeyboardAvoidingView>
  )

  return (
    <View className="pt-safe px-safe flex-1 bg-surface-0">
      <OnboardingTopBar
        step={step}
        position={getStepPosition(step, answers)}
        onExit={() => {
          Keyboard.dismiss()
          notifyOnboarding("Saved", "Come back here to pick up where you left.")
          onBack?.()
        }}
      />
      <View className="min-h-0 flex-1 flex-row gap-(--density-16)">
        {question}
        {isBeside ? (
          <View className="pb-safe-or-4 min-w-0 flex-1 pe-(--density-16)">
            <OnboardingPreview answers={answers} className="flex-1" />
          </View>
        ) : null}
      </View>
    </View>
  )
}

/** Android's back goes one question back, as the browser's does. */
function useAndroidBack(isOn: boolean, onBack: () => void) {
  const goBack = React.useEffectEvent(onBack)
  React.useEffect(() => {
    if (!isOn) return
    const subscription = BackHandler.addEventListener(
      "hardwareBackPress",
      () => {
        goBack()
        return true
      }
    )
    return () => subscription.remove()
  }, [isOn])
}

/** Each new question says its title; nothing else tells a screen reader. */
function useAnnouncedTitle(title: string) {
  const lastTitle = React.useRef(title)
  React.useEffect(() => {
    if (lastTitle.current === title) return
    lastTitle.current = title
    AccessibilityInfo.announceForAccessibility(title)
  }, [title])
}
