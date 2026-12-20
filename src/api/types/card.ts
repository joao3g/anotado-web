export type Card = {
    id: string
    title: string
    lastFourDigits: string | null // Exactly 4 digits as a string ("0123"), or null when not informed
    color: string // Hex WITHOUT "#"
    closingDay: number // 1..27
    dueDay: number // 1..28. Same month as the closing when dueDay > closingDay, else the month after.
    createdAt: string
}

export type CardCreate = {
    title: string
    lastFourDigits?: string
    color: string
    closingDay: number
    dueDay: number
}

export type CardUpdate = {
    id: string
    title?: string
    lastFourDigits?: string // "" clears it
    color?: string
    closingDay?: number
    dueDay?: number
}

// "Nubank •••• 1234", or only "Nubank" when the digits are not informed.
export const cardLabel = (card: Pick<Card, "title" | "lastFourDigits">) =>
    card.lastFourDigits ? `${card.title} •••• ${card.lastFourDigits}` : card.title;

// "Conferir fatura": the invoice file (base64) and the month the invoice is due ("YYYY-MM-01").
export type InvoiceCheckRequest = {
    month: string
    mediaType: "application/pdf" | "text/csv" | "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    data: string
}

// A line read from the invoice. amount is always positive with 2 decimals; kind says charge or credit.
export type InvoiceLine = {
    date: string | null // "YYYY-MM-DD"
    description: string
    amount: string
    kind: "PURCHASE" | "FEE" | "PAYMENT" | "REFUND" | "OTHER"
    installment: { number: number, total: number } | null
}

export type InvoiceAppExpense = {
    id: string
    title: string
    amount: string
    transactionDate: string // "YYYY-MM-DD"
    installmentNumber: number | null
}

export type InvoiceCheckResult = {
    month: string // "YYYY-MM"
    card: { id: string, title: string }
    matched: { line: InvoiceLine, expense: InvoiceAppExpense }[]
    missingInApp: InvoiceLine[]
    // Lines of this invoice that the app put in the previous one (bought just before the closing day, posted by the bank after it).
    // suggestedDate ("YYYY-MM-DD") moves the expense to this invoice. Only a suggestion: the user confirms.
    inPreviousInvoice: { line: InvoiceLine, expense: InvoiceAppExpense, suggestedDate: string }[]
    notOnInvoice: InvoiceAppExpense[]
    ignored: (InvoiceLine & { reason: "PAYMENT" | "REFUND" | "OTHER" | "INVALID" })[]
    totals: { invoiceCharges: string, invoiceCredits: string, app: string } // Money as "1234.56"
}
