// Family plan (Grátis / Premium). The API computes everything; the app only shows it.

export type PlanTier = "FREE" | "PREMIUM"
// FOUNDER = Premium forever. PAID = Premium while premiumUntil >= today (Brazil); kept after it ends (tier FREE).
export type PlanSource = "FOUNDER" | "PAID"
export type BillingCycle = "MONTHLY" | "YEARLY"
export type PlanResource = "CARDS" | "MEMBERS" | "RECURRENCES" | "INVOICE_CHECKS"

export type GroupPlan = {
    tier: PlanTier
    source: PlanSource | null
    premiumUntil: string | null // YYYY-MM-DD, last Premium day
}

// null = unlimited
export type PlanLimits = {
    members: number | null
    cards: number | null
    recurrences: number | null
    invoiceChecks: number | null // Per family per Brazil calendar month
}

export type PlanSummary = {
    plan: GroupPlan
    usage: { members: number, cards: number, recurrences: number, invoiceChecksThisMonth: number }
    limits: PlanLimits
    // active = the family has an Asaas subscription that renews. enabled = payments are set up on the server.
    billing: { cycle: BillingCycle | null, active: boolean, enabled: boolean }
}

// 402 body when creating above a limit. message is pt-BR, shown as it is.
export type PlanLimitHit = { code: "PLAN_LIMIT", resource: PlanResource, message: string }

// Premium price per family, as strings (money rule: shown with formatMoney from integer cents).
export const PLAN_PRICES: Record<BillingCycle, string> = { MONTHLY: "9.90", YEARLY: "99.00" };

export const planName = (plan: GroupPlan) => plan.tier === "PREMIUM" ? "Premium" : "Grátis";
