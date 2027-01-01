export type IncomeCreate = {
    title: string
    amount: number
    date: string
}

export type Income = {
    id: string
    title: string
    amount: string
    date: string // UTC midnight of the first day of the month, e.g. "2026-12-01T00:00:00.000Z"
    group: {
        id: string
        title: string
    }
    user: {
        id: string
        name: string
        email: string
    },
    createdAt: Date
}

export type IncomeUpdate = {
    id: string
    title?: string
    amount?: number
    date?: string
}

export type IncomeDuplicate = {
    ids: string[]
    date: string // Any day of the target month
    onlyIfEmpty?: boolean // The API refuses (409) when the target month already has incomes
}

export type IncomeTotal = {
    _sum: { amount: string },
}

// Carryover ("saldo anterior"): what was left in the previous months, never negative. Worked out by the API from the real data.
export type IncomeCarryover = {
    carryover: string // Into the month asked for, e.g. "800.00"
    previousCarryover: string // Into the month before it (for the balance badge)
}