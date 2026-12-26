// A workspace owner checks what they pay for, sees a limit coming, and changes
// plan knowing the exact charge. The next invoice is the page's signature: a
// sum people can read and try changes on. The website's App Shell, on touch:
// a phone stacks the cards and opens its dialogs as drawers; a tablet puts
// the usage three across, and a desktop lays the cards on the website's
// 12-column grid. The plans replace the page, as the website's #plans does,
// and Android's back leaves them.
//
// Everything a person has started lives here, above the layout: the trial
// seats and limit, the plan being picked, the open invoice and the dialogs,
// so turning the device and the theme switch keep them. The website reads
// its sample situation from ?state=; here the page menu picks it.
import * as React from "react"
import {
  BanIcon,
  CheckIcon,
  DownloadIcon,
  MinusIcon,
  PencilIcon,
} from "@fabricator-ui/icons-react-native"
import { type ScrollView, View } from "react-native"
import { useCSSVariable } from "uniwind"

import {
  type BillingInvoiceRecord,
  type BillingSample,
  getSampleState,
  SAMPLE_NOW,
} from "@/registry/bases/__base__/blocks/billing-01/lib/billing-data"
import {
  type BillingAccount,
  type BillingEstimate,
  type BillingSelection,
  formatDay,
  formatMoney,
  getBillingLead,
  getPlan,
  toEstimateDiff,
} from "@/registry/bases/__base__/blocks/billing-01/lib/billing-model"
import { parseNumber } from "@/registry/native/lib/motion-tokens"
import {
  AppShell,
  AppShellBreadcrumb,
  type AppShellBreadcrumbItem,
  AppShellContent,
  AppShellHeader,
  AppShellHeaderActions,
  AppShellMain,
  AppShellPageTitle,
  useAppShell,
} from "@/registry/native/ui/app-shell"
import { Text, TextStyle } from "@/registry/native/ui/text"

import type { BlockScreenProps } from "../block-screens"
import { BillingAlert } from "./components/billing-alerts"
import { BillingCardDialog } from "./components/billing-card-dialog"
import {
  BillingConfirm,
  BillingPageMenu,
  BillingWell,
  shareBilling,
} from "./components/billing-controls"
import { BillingDetailsCard } from "./components/billing-details-card"
import { BillingDetailsSheet } from "./components/billing-details-sheet"
import { BillingInvoiceDialog } from "./components/billing-invoice-dialog"
import { BillingInvoicesCard } from "./components/billing-invoices-card"
import { BillingNextInvoiceCard } from "./components/billing-next-invoice-card"
import { BillingPaymentCard } from "./components/billing-payment-card"
import { BillingPlanCard } from "./components/billing-plan-card"
import { BillingPlanPicker } from "./components/billing-plan-picker"
import { BillingSidebar } from "./components/billing-sidebar"
import { BillingUsageCards } from "./components/billing-usage-cards"
import { useBilling } from "./hooks/use-billing"
import { useBillingSample, useIsChangingPlan } from "./hooks/use-billing-view"
import { reaches, useContentWidth } from "./hooks/use-content-width"
import { getInvoiceShare, getInvoicesShare } from "./lib/billing-invoice-share"

/**
 * Two cards side by side on the grid's columns, or one under the other. The
 * columns are `grow-8` and `grow-4` from a zero basis: a `flex-8` doesn't
 * reach the native style here, and the cards' content would set the split.
 */
function GridRow({
  isRow,
  children,
}: {
  isRow: boolean
  children: React.ReactNode
}) {
  return (
    <View
      className={
        isRow
          ? "flex-row items-stretch gap-(--density-16)"
          : "gap-(--density-16)"
      }
    >
      {children}
    </View>
  )
}

/** What a canceled plan keeps and what stops, in the cancel dialog. */
function CancelEffects({ account }: { account: BillingAccount }) {
  const size = parseNumber(useCSSVariable("--density-icon-14"), 14)
  const lines = [
    {
      id: "projects",
      isKept: true,
      text: "Projects, customers and reports stay for 90 days, read only",
    },
    {
      id: "files",
      isKept: true,
      text: `${account.storageUsed} GB of files can be downloaded until then`,
    },
    {
      id: "automations",
      isKept: false,
      text: `6 automations stop on ${formatDay(account.periodEnd, SAMPLE_NOW)}`,
    },
  ]
  return (
    <BillingWell className="gap-(--density-8)">
      {lines.map((line) => (
        <View key={line.id} className="flex-row items-start gap-(--density-8)">
          <View className="mt-1 shrink-0">
            <TextStyle
              className={
                line.isKept ? "text-success-mark" : "text-destructive-mark"
              }
            >
              {line.isKept ? (
                <CheckIcon size={size} />
              ) : (
                <MinusIcon size={size} />
              )}
            </TextStyle>
          </View>
          <Text className="min-w-0 flex-1">{line.text}</Text>
        </View>
      ))}
    </BillingWell>
  )
}

function BillingScreen({
  sample,
  onSampleChange,
  onOpenBlock,
}: {
  sample: BillingSample
  onSampleChange: (sample: BillingSample) => void
  onOpenBlock?: (name: string) => void
}) {
  const { size } = useAppShell()
  const billing = useBilling(getSampleState(sample))
  const { account, card, invoices, isLoading, role } = billing.state
  const { isChangingPlan, openPlans, closePlans } = useIsChangingPlan()
  const [draft, setDraft] = React.useState<BillingEstimate | null>(null)
  const [selection, setSelection] = React.useState<BillingSelection>({
    planId: account.planId,
    interval: account.interval,
    seats: account.seats,
  })
  const [isUpdatingCard, setUpdatingCard] = React.useState(false)
  const [isEditingDetails, setEditingDetails] = React.useState(false)
  const [isCanceling, setCanceling] = React.useState(false)
  const [opened, setOpened] = React.useState<BillingInvoiceRecord | null>(null)
  const [isInvoiceOpen, setInvoiceOpen] = React.useState(false)
  // The website's `@container` is the page: its cards follow this width.
  const { width, onLayout } = useContentWidth()
  const scrollRef = React.useRef<React.ComponentRef<typeof ScrollView>>(null)

  const canManage = role === "owner"
  const plan = getPlan(account.planId)
  const estimate = draft ?? {
    seats: account.seats,
    extraRuns: account.extraRuns,
  }
  const isTrying = toEstimateDiff(account, estimate, SAMPLE_NOW).hasChanged
  const isMissingCard = card === null
  const failed = invoices.find(({ status }) => status === "failed")
  const isPicking = isChangingPlan && canManage
  const isWide = reaches(width, "2xl")
  const isGrid = reaches(width, "4xl")

  // The plans replace the page, so the scroll starts over with them.
  const wasPicking = React.useRef(isPicking)
  React.useEffect(() => {
    if (wasPicking.current === isPicking) return
    wasPicking.current = isPicking
    scrollRef.current?.scrollTo({ y: 0, animated: false })
  }, [isPicking])

  // Each visit to the plans starts from what the workspace is on.
  const seePlans = () => {
    const { planId, interval, seats } = account
    setSelection({ planId, interval, seats })
    openPlans()
  }

  const download = (invoice: BillingInvoiceRecord) =>
    shareBilling(getInvoiceShare(invoice))

  // A phone's trail is the way up, at title size: the workspace would fold
  // the rest into a menu, so it starts at Settings, as members-01's does.
  const trail: AppShellBreadcrumbItem[] = [
    ...(size === "phone" ? [] : [{ label: "Acme Inc" }]),
    onOpenBlock
      ? { label: "Settings", onSelect: () => onOpenBlock("settings-01") }
      : { label: "Settings" },
    ...(isPicking
      ? [{ label: "Billing", onSelect: closePlans }, { label: "Change plan" }]
      : [{ label: "Billing" }]),
  ]

  return (
    <>
      <AppShellMain>
        <AppShellHeader>
          <AppShellBreadcrumb items={trail} />
          <AppShellHeaderActions
            className="ms-auto"
            menuLabel="Billing options"
            menu={
              <BillingPageMenu
                sample={sample}
                onSampleChange={onSampleChange}
                groups={[
                  [
                    {
                      id: "download",
                      label: "Download all invoices",
                      icon: DownloadIcon,
                      onSelect: () => shareBilling(getInvoicesShare(invoices)),
                    },
                    ...(canManage
                      ? [
                          {
                            id: "details",
                            label: "Edit billing details…",
                            icon: PencilIcon,
                            onSelect: () => setEditingDetails(true),
                          },
                        ]
                      : []),
                  ],
                  ...(canManage && account.status !== "canceled"
                    ? [
                        [
                          {
                            id: "cancel",
                            label: "Cancel plan…",
                            icon: BanIcon,
                            isDestructive: true,
                            onSelect: () => setCanceling(true),
                          },
                        ],
                      ]
                    : []),
                ]}
              />
            }
          />
        </AppShellHeader>
        <AppShellContent ref={scrollRef} size="lg">
          <View className="gap-(--density-gap-24)" onLayout={onLayout}>
            <View className="gap-(--density-4)">
              <AppShellPageTitle>
                {isPicking ? "Change plan" : "Billing"}
              </AppShellPageTitle>
              <Text tone="muted" tabular>
                {isPicking
                  ? "Nothing changes until you confirm."
                  : isLoading
                    ? `${plan.name} plan.`
                    : getBillingLead(account, SAMPLE_NOW)}
              </Text>
            </View>
            {/* Laid out once the width is known, so a tablet never shows the
                phone's single column first. */}
            {width === 0 ? null : isPicking ? (
              <BillingPlanPicker
                account={account}
                card={card}
                width={width}
                selection={selection}
                onSelectionChange={setSelection}
                onCancel={closePlans}
                onConfirm={(next, change) => {
                  billing.changePlan(next, change)
                  setDraft(null)
                  closePlans()
                }}
              />
            ) : (
              <View className="gap-(--density-16)">
                <BillingAlert
                  state={billing.state}
                  onUpdateCard={() => setUpdatingCard(true)}
                  onKeepRunning={billing.keepRunning}
                  onEditDetails={() => setEditingDetails(true)}
                  onSeePlans={seePlans}
                />
                <GridRow isRow={isGrid}>
                  <BillingPlanCard
                    account={account}
                    canManage={canManage}
                    isPrimary={!isTrying && !isMissingCard && !failed}
                    onChangePlan={seePlans}
                    onKeepPlan={billing.keepPlan}
                    onResume={billing.resume}
                    className={
                      isGrid ? "min-w-0 shrink grow-8 basis-0" : undefined
                    }
                  />
                  <BillingPaymentCard
                    card={card}
                    canManage={canManage}
                    isDeclined={failed !== undefined}
                    onUpdateCard={() => setUpdatingCard(true)}
                    className={
                      isGrid ? "min-w-0 shrink grow-4 basis-0" : undefined
                    }
                  />
                </GridRow>
                <GridRow isRow={isGrid}>
                  <BillingNextInvoiceCard
                    account={account}
                    draft={estimate}
                    canManage={canManage}
                    isLoading={isLoading}
                    isWide={isWide}
                    onDraftChange={setDraft}
                    onApply={() => {
                      billing.applyEstimate(estimate)
                      setDraft(null)
                    }}
                    className={
                      isGrid ? "min-w-0 shrink grow-8 basis-0" : undefined
                    }
                  />
                  <BillingUsageCards
                    account={account}
                    isLoading={isLoading}
                    layout={isGrid ? "fill" : isWide ? "row" : "stack"}
                    className={
                      isGrid ? "min-w-0 shrink grow-4 basis-0" : undefined
                    }
                  />
                </GridRow>
                <GridRow isRow={isGrid}>
                  <BillingInvoicesCard
                    invoices={invoices}
                    isLoading={isLoading}
                    onOpen={(invoice) => {
                      setOpened(invoice)
                      setInvoiceOpen(true)
                    }}
                    onDownload={download}
                    className={
                      isGrid ? "min-w-0 shrink grow-8 basis-0" : undefined
                    }
                  />
                  <BillingDetailsCard
                    details={account.details}
                    canManage={canManage}
                    onEdit={() => setEditingDetails(true)}
                    className={
                      isGrid ? "min-w-0 shrink grow-4 basis-0" : undefined
                    }
                  />
                </GridRow>
              </View>
            )}
          </View>
        </AppShellContent>
      </AppShellMain>
      <BillingInvoiceDialog
        invoice={opened}
        isOpen={isInvoiceOpen}
        onOpenChange={setInvoiceOpen}
        onDownload={download}
      />
      <BillingCardDialog
        isOpen={isUpdatingCard}
        onOpenChange={setUpdatingCard}
        amountDue={failed && formatMoney(failed.total)}
        onSave={billing.saveCard}
      />
      <BillingDetailsSheet
        account={account}
        isOpen={isEditingDetails}
        onOpenChange={setEditingDetails}
        onSave={billing.saveDetails}
      />
      <BillingConfirm
        open={isCanceling}
        onOpenChange={setCanceling}
        title={`Cancel ${plan.name}?`}
        description={`It stays on until ${formatDay(account.periodEnd, SAMPLE_NOW)}, with no charges after that. You can resume until then.`}
        cancelLabel={`Keep ${plan.name}`}
        actionLabel="Cancel plan"
        isDestructive
        onConfirm={() => {
          billing.cancel()
          setDraft(null)
        }}
      >
        <CancelEffects account={account} />
      </BillingConfirm>
    </>
  )
}

export function Billing01Screen({ onExit, onOpenBlock }: BlockScreenProps) {
  const [sample, setSample] = useBillingSample()

  return (
    <AppShell storage={null} storageKey="billing-01">
      <BillingSidebar onOpenBlock={onOpenBlock} onSignOut={onExit} />
      <BillingScreen
        key={sample}
        sample={sample}
        onSampleChange={setSample}
        onOpenBlock={onOpenBlock}
      />
    </AppShell>
  )
}
