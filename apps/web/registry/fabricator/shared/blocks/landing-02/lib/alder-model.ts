// The arithmetic behind Alder's demos. Amounts are in cents, so a balance
// never drifts.

export type Purchase = {
  id: string
  name: string
  cents: number
  isDeclined?: boolean
}

export type Account = { cents: number; entries: Purchase[] }

/** A card payment: it lands on top and leaves the balance, unless frozen. */
export function pay(
  account: Account,
  purchase: Omit<Purchase, "isDeclined">,
  isFrozen: boolean
): Account {
  const isDeclined = isFrozen || purchase.cents > account.cents
  return {
    cents: isDeclined ? account.cents : account.cents - purchase.cents,
    entries: [{ ...purchase, isDeclined }, ...account.entries],
  }
}

/** What arrives abroad, with the fee taken before the exchange. */
export function getTransfer(
  euros: number,
  { rate, feeRate }: { rate: number; feeRate: number }
) {
  const fee = Math.round(euros * feeRate * 100) / 100
  return { fee, arrives: Math.round((euros - fee) * rate * 100) / 100 }
}

/** What each month's end holds when interest is paid monthly. */
export function getSavings(
  monthly: number,
  yearlyRate: number,
  months: number
) {
  let total = 0
  return Array.from({ length: months }, () => {
    total = (total + monthly) * (1 + yearlyRate / 12)
    return Math.round(total)
  })
}

export function formatCents(cents: number) {
  return `€${(cents / 100).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`
}

export function formatEuros(euros: number) {
  return `€${euros.toLocaleString("en-US")}`
}
