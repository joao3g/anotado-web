import { cardLabel } from "../../api/types/card";
import { formatMoney, PAYMENT_METHOD_MAP } from "../../utils";

// Made-up family month for the landing page previews (December 2026). Only the rows below are typed by hand:
// every total, share and KPI is computed from them in integer cents, so the preview always adds up
// (categories = Total = Despesas; Crédito = its card lines; payment methods = Despesas; Saldo = Entradas - Despesas).

type PaymentMethod = keyof typeof PAYMENT_METHOD_MAP;

type SampleCategory = { key: string, title: string, color: string }; // color: hex WITHOUT "#", like the API
type SampleCard = { key: string, title: string, lastFourDigits: string, dueDate: string }; // dueDate: "YYYY-MM-DD"
type SampleExpense = { title: string, category: string, cents: number, method: PaymentMethod, card?: string };

export const SAMPLE_MONTH_NAME = "dezembro";
export const SAMPLE_MONTH_LONG = "dezembro de 2026";

const CATEGORIES: SampleCategory[] = [
    { key: "casa", title: "Casa", color: "2563EB" },
    { key: "mercado", title: "Mercado", color: "009A4D" },
    { key: "escola", title: "Escola", color: "C37F00" },
    { key: "lazer", title: "Lazer", color: "796AE5" },
];

// Ana's card closes on the 3rd and is due on the 10th; the house card closes on the 8th and is due on the 15th.
export const SAMPLE_CARDS: SampleCard[] = [
    { key: "ana", title: "Cartão da Ana", lastFourDigits: "4821", dueDate: "2026-12-10" },
    { key: "casa", title: "Cartão da casa", lastFourDigits: "0937", dueDate: "2026-12-15" },
];

const INCOMES = [
    { title: "Salário da Ana", cents: 520000 },
    { title: "Salário do Pedro", cents: 325000 },
];

// Every CREDIT row has a card; other methods never do (same rule as the app).
const EXPENSES: SampleExpense[] = [
    { title: "Aluguel", category: "casa", cents: 220000, method: "DEBIT" },
    { title: "Conta de luz", category: "casa", cents: 28740, method: "DEBIT" },
    { title: "Internet", category: "casa", cents: 11990, method: "CREDIT", card: "casa" },
    { title: "Geladeira nova (4/10)", category: "casa", cents: 34990, method: "CREDIT", card: "ana" },
    { title: "Supermercado do mês", category: "mercado", cents: 118997, method: "CREDIT", card: "ana" },
    { title: "Feira", category: "mercado", cents: 15280, method: "DEBIT" },
    { title: "Mercado no vale", category: "mercado", cents: 20000, method: "VOUCHER" },
    { title: "Material escolar (2/3)", category: "escola", cents: 98000, method: "CREDIT", card: "ana" },
    { title: "Cinema", category: "lazer", cents: 9860, method: "CREDIT", card: "casa" },
    { title: "Streaming", category: "lazer", cents: 5590, method: "CREDIT", card: "casa" },
    { title: "Presente de Natal", category: "lazer", cents: 45000, method: "CREDIT", card: "casa" },
];

const sum = (values: number[]) => values.reduce((acc, value) => acc + value, 0);

export const incomeCents = sum(INCOMES.map(income => income.cents));
export const expenseCents = sum(EXPENSES.map(expense => expense.cents));
export const balanceCents = incomeCents - expenseCents;

// Largest first, like the Dashboard.
export const categoryRows = CATEGORIES
    .map(category => ({ ...category, cents: sum(EXPENSES.filter(expense => expense.category === category.key).map(expense => expense.cents)) }))
    .sort((a, b) => b.cents - a.cents);
export const categoryTotalCents = sum(categoryRows.map(row => row.cents));

// One line per card (each card has one due date this month), sorted by due date like the Dashboard.
export const invoiceRows = SAMPLE_CARDS
    .map(card => ({
        key: card.key,
        label: cardLabel(card),
        title: card.title,
        lastFourDigits: card.lastFourDigits,
        dueDate: card.dueDate,
        cents: sum(EXPENSES.filter(expense => expense.method === "CREDIT" && expense.card === card.key).map(expense => expense.cents))
    }))
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate));

const creditCents = sum(invoiceRows.map(invoice => invoice.cents));
const methodCents = (method: Exclude<PaymentMethod, "CREDIT">) => sum(EXPENSES.filter(expense => expense.method === method).map(expense => expense.cents));

export const methodRows = ([
    { method: "CREDIT", cents: creditCents },
    { method: "DEBIT", cents: methodCents("DEBIT") },
    { method: "VOUCHER", cents: methodCents("VOUCHER") },
] as const)
    .map(row => ({ ...row, label: PAYMENT_METHOD_MAP[row.method] }))
    .sort((a, b) => b.cents - a.cents);
export const methodTotalCents = sum(methodRows.map(row => row.cents));

// "10 de dez." from "2026-12-10", as text: no Date, so the day can't shift with the time zone.
const MONTHS_SHORT = ["jan.", "fev.", "mar.", "abr.", "mai.", "jun.", "jul.", "ago.", "set.", "out.", "nov.", "dez."];
export const shortDay = (date: string) => `${Number(date.slice(8, 10))} de ${MONTHS_SHORT[Number(date.slice(5, 7)) - 1]}`;

export const money = (cents: number) => formatMoney(String(cents));

// What the decorative preview says, for screen readers (the preview itself is aria-hidden).
export const dashboardDescription = [
    `Exemplo do painel do Anotado em ${SAMPLE_MONTH_LONG}: saldo do mês ${money(balanceCents)}, entradas ${money(incomeCents)} e despesas ${money(expenseCents)}.`,
    `Por categoria: ${categoryRows.map(row => `${row.title} ${money(row.cents)}`).join(", ")}.`,
    `Formas de pagamento: ${methodRows.map(row => `${row.label} ${money(row.cents)}`).join(", ")};`,
    `no crédito, ${invoiceRows.map(invoice => `${invoice.label} ${money(invoice.cents)} com vencimento em ${shortDay(invoice.dueDate)}`).join(" e ")}.`,
].join(" ");

// "O mês inteiro de relance": the two months before are fixed samples; December is the month above.
export const monthBars = [
    { name: "Out", longName: "outubro", incomeCents: 845000, expenseCents: 598040 },
    { name: "Nov", longName: "novembro", incomeCents: 845000, expenseCents: 654010 },
    { name: "Dez", longName: "dezembro", incomeCents, expenseCents },
];

// Dev-only safety net: if someone edits the rows by hand and breaks the rule, the console says so.
if (import.meta.env.DEV && (categoryTotalCents !== expenseCents || methodTotalCents !== expenseCents)) {
    console.error("[landing sample]: the sample totals do not add up");
}
