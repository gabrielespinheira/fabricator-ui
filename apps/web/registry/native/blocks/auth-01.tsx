// Every way into the app in one screen: sign in, sign up, a forgotten
// password, and the code that confirms an address. The flow is the website's
// own; to make it yours, pass your auth library's calls as `actions` in place
// of lib/auth-sample, and open your app in `onSignedIn`.
import * as React from "react"
import { CircleCheckIcon } from "@fabricator-ui/icons-react-native"
import { AccessibilityInfo, BackHandler, Linking, View } from "react-native"
import { useCSSVariable } from "uniwind"

import { useAuthFlow } from "@/registry/bases/__base__/blocks/auth-01/hooks/use-auth-flow"
import {
  type AuthActions,
  type AuthConfirmation,
  type AuthLink,
  type AuthProvider,
  type AuthView,
  RESET_STEPS,
} from "@/registry/bases/__base__/blocks/auth-01/lib/auth-model"
import { sampleAuthActions } from "@/registry/bases/__base__/blocks/auth-01/lib/auth-sample"
import { AuthCodeForm } from "@/registry/native/blocks/auth-01/components/auth-code-form"
import {
  AuthAside,
  AuthFrame,
  AuthHeading,
} from "@/registry/native/blocks/auth-01/components/auth-frame"
import { AuthLinkScreen } from "@/registry/native/blocks/auth-01/components/auth-link-screen"
import { AuthLinkSent } from "@/registry/native/blocks/auth-01/components/auth-link-sent"
import { AuthNewPasswordForm } from "@/registry/native/blocks/auth-01/components/auth-new-password-form"
import { AuthProviders } from "@/registry/native/blocks/auth-01/components/auth-providers"
import { AuthResetForm } from "@/registry/native/blocks/auth-01/components/auth-reset-form"
import { AuthSignInForm } from "@/registry/native/blocks/auth-01/components/auth-sign-in-form"
import {
  AuthSignUpForm,
  AuthTerms,
} from "@/registry/native/blocks/auth-01/components/auth-sign-up-form"
import { parseNumber } from "@/registry/native/lib/motion-tokens"
import { Button } from "@/registry/native/ui/button"
import { Field, FieldGroup, FieldTitle } from "@/registry/native/ui/field"
import { Text, TextStyle } from "@/registry/native/ui/text"

const noop = () => {}

const ALL_PROVIDERS: readonly AuthProvider[] = ["google", "apple"]

function openURL(url: string) {
  void Linking.openURL(url)
}

function Auth01({
  actions = sampleAuthActions,
  confirmWith = "code",
  link,
  onLinkClose = noop,
  providers = ALL_PROVIDERS,
  minPasswordLength,
  defaultView = "sign-in",
  lastUsed,
  onSignedIn = noop,
  onOpenURL = openURL,
}: {
  actions?: AuthActions
  /** What your auth library emails: a 6-digit code, or a link. */
  confirmWith?: AuthConfirmation
  /** The emailed link that opened this screen, if one did. */
  link?: AuthLink
  /** The person left the link for another screen: stop passing it. */
  onLinkClose?: () => void
  /** The accounts people can continue with. An empty list hides them. */
  providers?: readonly AuthProvider[]
  /** The shortest password your server takes. The default is 8. */
  minPasswordLength?: number
  /** The screen to start on, e.g. "sign-up". */
  defaultView?: AuthView
  /** Marked on sign in, so people come back the way they came last time. */
  lastUsed?: AuthProvider
  /** Open the app here; the screen stays pending until it does. */
  onSignedIn?: () => void
  /** Help, terms and the person's inbox. The browser opens them by default. */
  onOpenURL?: (url: string) => void
}) {
  const [requestedView, open] = useViewStack(defaultView)
  const flow = useAuthFlow({
    requestedView,
    openView: open,
    actions,
    confirmWith,
    onSignedIn,
  })
  const { view, info, sent, pending } = flow
  const { aside } = info
  const isPending = pending !== undefined
  useAnnouncedTitle(info.title)

  const renderScreen = () => {
    switch (view) {
      case "sign-in":
        return (
          <>
            <AuthProviders
              providers={providers}
              pending={pending}
              lastUsed={lastUsed}
              onSelect={flow.continueWith}
            />
            <AuthSignInForm
              email={flow.email}
              pending={pending}
              onEmailChange={flow.setEmail}
              onOpen={open}
              onSubmit={flow.signIn}
            />
          </>
        )
      case "sign-up":
        return (
          <>
            <AuthProviders
              providers={providers}
              pending={pending}
              onSelect={flow.continueWith}
            />
            <AuthSignUpForm
              email={flow.email}
              draft={flow.draft}
              pending={pending}
              minPasswordLength={minPasswordLength}
              onEmailChange={flow.setEmail}
              onOpen={open}
              onSubmit={flow.signUp}
            />
            <AuthTerms onOpenURL={onOpenURL} />
          </>
        )
      case "confirm-sign-in":
      case "confirm-sign-up":
      case "reset-code":
        if (!sent) return null
        return confirmWith === "link" ? (
          <AuthLinkSent
            email={sent.email}
            onChangeEmail={() => open(info.entry)}
            onOpenURL={onOpenURL}
            onResend={() => flow.resendCode(sent)}
          />
        ) : (
          <AuthCodeForm
            email={sent.email}
            defaultFailure={flow.codeFailure}
            isPending={isPending}
            onResend={() => flow.resendCode(sent)}
            onVerify={(code) => flow.verifyCode(sent, code)}
            onChangeEmail={() => open(info.entry)}
            onOpenURL={onOpenURL}
          />
        )
      case "forgot-password":
        return (
          <AuthResetForm
            email={flow.email}
            isReturning={sent?.purpose === "reset-password"}
            isPending={isPending}
            onEmailChange={flow.setEmail}
            onOpen={open}
            onSubmit={flow.startReset}
          />
        )
      case "new-password":
        return (
          <AuthNewPasswordForm
            isPending={isPending}
            minPasswordLength={minPasswordLength}
            onSubmit={flow.resetPassword}
          />
        )
      case "password-updated":
        return sent ? (
          <AuthPasswordUpdated
            email={sent.email}
            onSignIn={() => open("sign-in")}
          />
        ) : null
    }
  }

  if (link) {
    return (
      <AuthLinkScreen
        link={link}
        isPending={isPending}
        minPasswordLength={minPasswordLength}
        onOpen={(next) => {
          open(next)
          onLinkClose()
        }}
        onOpenURL={onOpenURL}
        onSubmit={flow.resetPasswordByLink}
      />
    )
  }

  return (
    <AuthFrame
      onOpenURL={onOpenURL}
      aside={
        aside ? (
          <AuthAside
            question={aside.question}
            link={aside.label}
            onPress={() => open(aside.view)}
          />
        ) : undefined
      }
    >
      <AuthHeading
        title={info.title}
        aside={<AuthProgress step={info.step} view={view} />}
      >
        {info.lead}
      </AuthHeading>
      <React.Fragment key={view}>{renderScreen()}</React.Fragment>
    </AuthFrame>
  )
}

/** The screens passed through, so Android's back returns to the one before. */
function useViewStack(defaultView: AuthView) {
  const [stack, setStack] = React.useState<AuthView[]>([defaultView])
  const canGoBack = stack.length > 1

  React.useEffect(() => {
    if (!canGoBack) return
    const subscription = BackHandler.addEventListener(
      "hardwareBackPress",
      () => {
        setStack((current) => current.slice(0, -1))
        return true
      }
    )
    return () => subscription.remove()
  }, [canGoBack])

  // A screen already passed is gone back to, not opened again on top.
  const open = (next: AuthView) =>
    setStack((current) => {
      const index = current.indexOf(next)
      return index === -1 ? [...current, next] : current.slice(0, index + 1)
    })

  return [stack.at(-1) ?? defaultView, open] as const
}

/** Each new screen says its title; nothing else tells a screen reader. */
function useAnnouncedTitle(title: string) {
  const lastTitleRef = React.useRef(title)

  React.useEffect(() => {
    if (lastTitleRef.current === title) return
    lastTitleRef.current = title
    AccessibilityInfo.announceForAccessibility(title)
  }, [title])
}

/** "Step 2 of 3" through a password reset, and a mark at its end. */
function AuthProgress({ step, view }: { step?: number; view: AuthView }) {
  const iconSize = parseNumber(useCSSVariable("--density-24"), 24)
  if (step) {
    return (
      <Text variant="sm" tone="muted" tabular className="shrink-0">
        Step {step} of {RESET_STEPS}
      </Text>
    )
  }
  if (view !== "password-updated") return null
  return (
    <View className="shrink-0 self-center">
      <TextStyle className="text-success-mark">
        <CircleCheckIcon size={iconSize} />
      </TextStyle>
    </View>
  )
}

function AuthPasswordUpdated({
  email,
  onSignIn,
}: {
  email: string
  onSignIn: () => void
}) {
  return (
    <FieldGroup>
      <Field>
        <FieldTitle>Account</FieldTitle>
        <View className="min-h-(--density-36) justify-center rounded-(--radius-control) bg-hover px-(--density-10) py-(--density-8)">
          <Text>{email}</Text>
        </View>
      </Field>
      <Button role="link" className="w-full" onPress={onSignIn}>
        <Text>Sign in</Text>
      </Button>
    </FieldGroup>
  )
}

export { Auth01 }
