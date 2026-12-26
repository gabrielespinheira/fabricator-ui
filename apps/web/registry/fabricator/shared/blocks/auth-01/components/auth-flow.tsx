"use client"

import * as React from "react"

import { AuthCodeForm } from "@/registry/bases/__base__/blocks/auth-01/components/auth-code-form"
import {
  AuthFrame,
  AuthHeading,
} from "@/registry/bases/__base__/blocks/auth-01/components/auth-frame"
import { AuthLinkScreen } from "@/registry/bases/__base__/blocks/auth-01/components/auth-link-screen"
import { AuthLinkSent } from "@/registry/bases/__base__/blocks/auth-01/components/auth-link-sent"
import { AuthNewPasswordForm } from "@/registry/bases/__base__/blocks/auth-01/components/auth-new-password-form"
import { AuthProviders } from "@/registry/bases/__base__/blocks/auth-01/components/auth-providers"
import { AuthResetForm } from "@/registry/bases/__base__/blocks/auth-01/components/auth-reset-form"
import { AuthSignInForm } from "@/registry/bases/__base__/blocks/auth-01/components/auth-sign-in-form"
import {
  AuthSignUpForm,
  AuthTerms,
} from "@/registry/bases/__base__/blocks/auth-01/components/auth-sign-up-form"
import { useAuthFlow } from "@/registry/bases/__base__/blocks/auth-01/hooks/use-auth-flow"
import { useAuthView } from "@/registry/bases/__base__/blocks/auth-01/hooks/use-auth-view"
import {
  type AuthActions,
  type AuthConfirmation,
  type AuthLink,
  type AuthProvider,
  type AuthView,
  RESET_STEPS,
} from "@/registry/bases/__base__/blocks/auth-01/lib/auth-model"
import { buttonVariants } from "@/registry/bases/__base__/ui/button"
import {
  Field,
  FieldGroup,
  FieldTitle,
} from "@/registry/bases/__base__/ui/field"
import { IconPlaceholder } from "@/app/(create)/components/icon-placeholder"

const ALL_PROVIDERS: readonly AuthProvider[] = ["google", "apple"]

export function AuthFlow({
  actions,
  confirmWith = "code",
  link,
  providers = ALL_PROVIDERS,
  minPasswordLength,
  lastUsed,
  onSignedIn,
}: {
  actions: AuthActions
  /** What your auth library emails: a 6-digit code, or a link. */
  confirmWith?: AuthConfirmation
  /** The emailed link that opened this page, if one did. */
  link?: AuthLink
  /** The accounts people can continue with. An empty list hides them. */
  providers?: readonly AuthProvider[]
  /** The shortest password your server takes. The default is 8. */
  minPasswordLength?: number
  /** Marked on sign in, so people come back the way they came last time. */
  lastUsed?: AuthProvider
  /** Open the app here; the screen stays pending until it does. */
  onSignedIn: () => void
}) {
  const [requestedView, openView] = useAuthView()
  const flow = useAuthFlow({
    requestedView,
    openView,
    actions,
    confirmWith,
    onSignedIn,
  })
  const { view, info, sent, pending, clearPending } = flow
  const headingRef = useArrivalFocus(view)

  // Back from a provider can restore this page as it was left, still waiting.
  React.useEffect(() => {
    const handlePageShow = (event: PageTransitionEvent) => {
      if (event.persisted) clearPending()
    }
    window.addEventListener("pageshow", handlePageShow)
    return () => window.removeEventListener("pageshow", handlePageShow)
  }, [clearPending])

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
              onSubmit={flow.signUp}
            />
            <AuthTerms />
          </>
        )
      case "confirm-sign-in":
      case "confirm-sign-up":
      case "reset-code":
        if (!sent) return null
        return confirmWith === "link" ? (
          <AuthLinkSent
            email={sent.email}
            changeView={info.entry}
            onResend={() => flow.resendCode(sent)}
          />
        ) : (
          <AuthCodeForm
            email={sent.email}
            changeView={info.entry}
            defaultFailure={flow.codeFailure}
            isPending={pending !== undefined}
            onResend={() => flow.resendCode(sent)}
            onVerify={(code) => flow.verifyCode(sent, code)}
          />
        )
      case "forgot-password":
        return (
          <AuthResetForm
            email={flow.email}
            isPending={pending !== undefined}
            onEmailChange={flow.setEmail}
            onSubmit={flow.startReset}
          />
        )
      case "new-password":
        return (
          sent && (
            <AuthNewPasswordForm
              email={sent.email}
              isPending={pending !== undefined}
              minPasswordLength={minPasswordLength}
              onSubmit={flow.resetPassword}
            />
          )
        )
      case "password-updated":
        return sent && <AuthPasswordUpdated email={sent.email} />
    }
  }

  if (link) {
    return (
      <AuthLinkScreen
        link={link}
        isPending={pending !== undefined}
        minPasswordLength={minPasswordLength}
        onSubmit={flow.resetPasswordByLink}
      />
    )
  }

  return (
    <AuthFrame aside={info.aside}>
      <AuthHeading
        headingRef={headingRef}
        title={info.title}
        aside={<AuthProgress step={info.step} view={view} title={info.title} />}
      >
        {info.lead}
      </AuthHeading>
      <React.Fragment key={view}>{renderScreen()}</React.Fragment>
    </AuthFrame>
  )
}

/**
 * Puts the focus where a screen starts. On a touch screen that is the title, as
 * a field would open the keyboard over the page, except for a code or a new
 * password: typing is all those are for.
 */
function useArrivalFocus(view: AuthView) {
  const headingRef = React.useRef<HTMLHeadingElement>(null)
  const lastViewRef = React.useRef(view)

  React.useEffect(() => {
    const isFirst = lastViewRef.current === view
    lastViewRef.current = view
    const isTouch = window.matchMedia("(pointer: coarse)").matches
    // The page just loaded; framed, it would take the focus from the one
    // around it.
    if (isFirst && (isTouch || window.self !== window.top)) return
    const field = document.querySelector<HTMLInputElement>(
      "input[data-auth-arrival]"
    )
    const isTyping = view === "new-password" || field?.name === "code"
    if (!field || (isTouch && !isTyping)) {
      headingRef.current?.focus()
      return
    }
    field.focus({ preventScroll: isFirst })
    if (field.type === "email") field.select()
  }, [view])

  return headingRef
}

/** "Step 2 of 3" through a password reset, and a mark at its end. */
function AuthProgress({
  step,
  view,
  title,
}: {
  step?: number
  view: AuthView
  title: string
}) {
  if (step) {
    return (
      <p
        role="status"
        className="shrink-0 text-(length:--type-sm-size) leading-(--type-sm-leading) text-muted-foreground tabular-nums"
      >
        Step {step} of {RESET_STEPS}
        <span className="sr-only">: {title}</span>
      </p>
    )
  }
  if (view !== "password-updated") return null
  return (
    <IconPlaceholder
      lucide="CircleCheckIcon"
      tabler="IconCircleCheck"
      hugeicons="CheckmarkCircle02Icon"
      phosphor="CheckCircleIcon"
      remixicon="RiCheckboxCircleLine"
      className="size-(--density-24) shrink-0 self-center text-success-mark"
    />
  )
}

function AuthPasswordUpdated({ email }: { email: string }) {
  return (
    <FieldGroup>
      <Field>
        <FieldTitle>Account</FieldTitle>
        <p className="min-h-(--density-36) rounded-(--radius-control) bg-hover px-(--density-10) py-(--density-8) text-(length:--type-base-size) leading-(--type-base-leading) wrap-anywhere">
          {email}
        </p>
      </Field>
      <a
        href="#sign-in"
        data-slot="button"
        className={buttonVariants({ className: "w-full" })}
      >
        Sign in
      </a>
    </FieldGroup>
  )
}
