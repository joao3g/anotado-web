import { CardSkeleton } from '../components/CardSkeleton';
import { EmptyState } from '../components/EmptyState';
import { LoadingSkeleton } from '../components/LoadingSkeleton';
import { ExpensesVsIncomesBarChart } from '../components/charts/BarChart';
import type { Expense, ExpenseCard, ExpenseSummarized } from '../api/types/expense';
import type { Income } from '../api/types/income';
import { cardLabel } from '../api/types/card';
import { amountToCents, centsToAmountString, formatMoney, formatShare, getMonthAndYearString, getMonthOffset, PAYMENT_METHOD_MAP, UNCATEGORIZED_COLOR, UNCATEGORIZED_TITLE } from '../utils';
import { downloadCsv, toCsv } from '../csv';
import { useToast } from '../hooks/useToast';
import { ArrowDownRight, ArrowUpRight, CalendarOff, CreditCard, Download, Minus, TrendingDown, TrendingUp, Wallet } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { Button } from '../components/Button';
import { BasicTable } from '../components/Table';
import { useDate } from '../hooks/useDate';
import { useQueries, useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';
import { useState } from 'react';
import { AddOrEditExpenseModal } from '../components/modals/AddOrEditExpenseModal';
import { AddOrEditIncomeModal } from '../components/modals/AddOrEditIncomeModal';
import { queryClient } from '../Routes';
import { expensesByMonthQuery, expensesSummarizedByMonthQuery } from '../queries/expenses';
import { carryoverByMonthQuery, incomesByMonthQuery } from '../queries/incomes';

// "2 de dez." UTC: the stored date is UTC midnight, so local time (UTC-3) would show the day before.
const shortDay = (date: string) => new Date(date).toLocaleDateString("pt-BR", { day: "numeric", month: "short", timeZone: "UTC" });

// Desktop: two independent columns under the KPIs. self-start: a column is never stretched to the other's height
// (the KPI row keeps stretching, so its cards stay the same height). Phones: the wrappers disappear (contents) and
// each card keeps its order-*.
const LEFT_COLUMN = "contents md:flex md:flex-col md:gap-6 md:col-span-4 md:self-start md:min-w-0";
const RIGHT_COLUMN = "contents md:flex md:flex-col md:gap-6 md:col-span-2 md:self-start md:min-w-0";

// Fixed chart height (not an aspect ratio), so the skeleton block has the same height at every width.
const BAR_CHART_HEIGHT = 220;
const BAR_CHART_HEIGHT_CLASS = "h-[220px]";

// Latest added first. Sorts a copy: the array is the TanStack Query cache, shared with other pages.
// Meta line: "Mercado · 2 de dez. · vence 10 de dez. · Nubank •••• 4821". For CREDIT the due date comes before
// the card, so the line clamp on phones cuts the card name, never the date.
function getExpenseTableData(expenses: Expense[] | undefined) {
    return expenses && [...expenses]
        .sort((a: Expense, b: Expense) => (new Date(b.createdAt)).getTime() - (new Date(a.createdAt)).getTime())
        .slice(0, 6)
        .map(expense => {
            const sameDay = expense.transactionDate.slice(0, 10) === expense.dueDate.slice(0, 10);
            return {
                title: expense.title,
                color: `#${expense.category?.color ?? UNCATEGORIZED_COLOR}`,
                description: [
                    expense.category?.title ?? UNCATEGORIZED_TITLE,
                    shortDay(expense.transactionDate),
                    ...(sameDay ? [] : [`vence ${shortDay(expense.dueDate)}`]),
                    // CREDIT: the card says it (shorter than "Crédito · Nubank •••• 4821").
                    expense.card ? cardLabel(expense.card) : PAYMENT_METHOD_MAP[expense.paymentMethod]
                ],
                valueCents: amountToCents(expense.amount)
            }
        });
}

// At most 8 rows (the skeleton shows 8): all categories when they fit, else the top 7 + "Outras categorias (n)".
const CATEGORY_ROWS = 8;

// Integer cents. The total is the sum of the rows, so the rows always add up to the "Total" line.
function getCategoryRows(expensesSummarized: ExpenseSummarized | undefined) {
    const items = (expensesSummarized?.summarizedByCategory ?? [])
        .map(item => ({
            key: item.categoryId ?? "uncategorized",
            name: item.categoryTitle ?? UNCATEGORIZED_TITLE,
            color: `#${item.categoryColor ?? UNCATEGORIZED_COLOR}`,
            cents: amountToCents(item._sum.amount)
        }))
        .sort((a, b) => b.cents - a.cents);
    const totalCents = items.reduce((acc, item) => acc + item.cents, 0);

    if (items.length <= CATEGORY_ROWS) return { rows: items, totalCents };

    const rest = items.slice(CATEGORY_ROWS - 1);
    return {
        rows: [
            ...items.slice(0, CATEGORY_ROWS - 1),
            { key: "others", name: `Outras categorias (${rest.length})`, color: `#${UNCATEGORIZED_COLOR}`, cents: rest.reduce((acc, item) => acc + item.cents, 0) }
        ],
        totalCents
    };
}

type InvoiceRow = { key: string, card: ExpenseCard | null, dueDate: string, cents: number };

// Payment methods and card invoices from the same list of the month's expenses (the one the Despesas KPI sums),
// in integer cents. Crédito is the sum of its invoice lines, so they always match exactly.
// One invoice line per card and due date: a card has two only when its due day changed (past rows keep theirs).
function getPaymentRows(expenses: Expense[] | undefined) {
    const otherCents = { DEBIT: 0, VOUCHER: 0 };
    const invoices = new Map<string, InvoiceRow>();

    for (const expense of expenses ?? []) {
        const cents = amountToCents(expense.amount);
        if (expense.paymentMethod === "CREDIT") {
            // Text only ("YYYY-MM-DD"): no Date, so the day never shifts.
            const dueDate = expense.dueDate.slice(0, 10);
            const key = `${expense.card?.id ?? "none"}|${dueDate}`;
            const invoice = invoices.get(key) ?? { key, card: expense.card, dueDate, cents: 0 };
            invoice.cents += cents;
            invoices.set(key, invoice);
        } else {
            otherCents[expense.paymentMethod] += cents;
        }
    }

    const invoiceRows = [...invoices.values()].sort((a, b) => a.dueDate.localeCompare(b.dueDate) || b.cents - a.cents);
    const creditCents = invoiceRows.reduce((acc, invoice) => acc + invoice.cents, 0);
    // Largest first; a method with nothing in the month is hidden.
    const methods = ([
        { paymentMethod: "CREDIT", cents: creditCents },
        { paymentMethod: "DEBIT", cents: otherCents.DEBIT },
        { paymentMethod: "VOUCHER", cents: otherCents.VOUCHER }
    ] as const)
        .filter(method => method.cents > 0)
        .sort((a, b) => b.cents - a.cents);
    const totalCents = methods.reduce((acc, method) => acc + method.cents, 0);

    return { methods, invoiceRows, totalCents };
}

// Months as a number (year * 12 + month) to compare them without parsing dates.
const monthIndex = (date: Date) => date.getFullYear() * 12 + date.getMonth();

function getIncomesVsExpensesBarChartData(startDate: Date, expensesTotalCents: number[], incomesTotalCents: number[]) {
    startDate.setMonth(startDate.getMonth() - 2);

    if (expensesTotalCents.length !== incomesTotalCents.length) throw "expensesTotal and incomesTotal need to have the same size!";

    // Today's real month, not the one on screen: after it, a month only has what is already registered.
    const thisMonth = monthIndex(new Date());
    const data = [];
    for (let index = 0; index < incomesTotalCents.length; index++) {
        const monthName = startDate.toLocaleDateString("pt-BR", { month: "long" });
        data.push({
            name: monthName[0].toUpperCase() + monthName.slice(1),
            // Integer cents: the chart formats them with formatMoney.
            expense: expensesTotalCents[index],
            income: incomesTotalCents[index],
            partial: monthIndex(startDate) > thisMonth
        });

        startDate = getMonthOffset(startDate, +1);
    }

    return data;
}

// "2026-11-03T00:00:00.000Z" -> "03/11/2026". String only: a Date object could shift the day (UTC-3).
function formatReportDate(isoDate: string) {
    const [year, month, day] = isoDate.slice(0, 10).split("-");
    return `${day}/${month}/${year}`;
}

// "250.9" -> "250,90". Integer cents, decimal comma for spreadsheets in pt-BR.
function formatReportAmount(amount: string) {
    return centsToAmountString(amountToCents(amount)).replace(".", ",");
}

function getMonthReportRows(incomes: Income[] | undefined, expenses: Expense[] | undefined) {
    const header = ["Tipo", "Título", "Descrição", "Categoria", "Forma de pagamento", "Cartão", "Parcela", "Data da compra", "Vencimento", "Valor (R$)"];

    const incomeRows = (incomes ?? []).map(income => [
        "Entrada",
        income.title,
        "", "", "", "", "", "",
        formatReportDate(income.date),
        formatReportAmount(income.amount)
    ]);

    // Copy before sorting: the array is the TanStack Query cache.
    const expenseRows = [...(expenses ?? [])]
        .sort((a, b) => a.dueDate.localeCompare(b.dueDate) || a.transactionDate.localeCompare(b.transactionDate))
        .map(expense => [
            "Despesa",
            expense.title,
            expense.description ?? "",
            expense.category?.title ?? UNCATEGORIZED_TITLE,
            PAYMENT_METHOD_MAP[expense.paymentMethod],
            expense.card ? cardLabel(expense.card) : "",
            expense.installmentNumber === null
                ? ""
                : expense.recurrence?.totalInstallments
                    ? `${expense.installmentNumber}/${expense.recurrence.totalInstallments}`
                    : String(expense.installmentNumber),
            formatReportDate(expense.transactionDate),
            formatReportDate(expense.dueDate),
            formatReportAmount(expense.amount)
        ]);

    return [header, ...incomeRows, ...expenseRows];
}

type BarChartRow = ReturnType<typeof getIncomesVsExpensesBarChartData>[number];

// Month-over-month change as words (not a green/red badge): readable on touch and by screen readers.
function Comparison(props: { previousCents: number, currentCents: number, monthName: string }) {
    const { previousCents, currentCents, monthName } = props;
    if (previousCents === 0) return <span className="text-xs text-neutral-600">{`Sem dados de ${monthName}`}</span>;
    if (previousCents === currentCents) {
        return <span className="flex items-center gap-1 text-xs text-neutral-600"><Minus size={14} aria-hidden="true" />{`Igual a ${monthName}`}</span>;
    }
    const up = currentCents > previousCents;
    const Arrow = up ? ArrowUpRight : ArrowDownRight;
    return (
        <span className="flex items-start gap-1 text-xs text-neutral-600">
            <Arrow size={14} className="shrink-0 mt-px" aria-hidden="true" />
            {`${formatShare(Math.abs(currentCents - previousCents), Math.abs(previousCents))} ${up ? "a mais" : "a menos"} que ${monthName}`}
        </span>
    );
}

type KpiCardProps = {
    icon: React.ReactNode
    label: string
    amount: string // Already formatted, with its sign
    compact?: boolean // Half width on phones (Entradas | Despesas)
    children?: React.ReactNode // Lines under the amount
}

function KpiCard(props: KpiCardProps) {
    // Never shorten or wrap a number: long amounts get a smaller font instead (half-width cards on phones).
    const size = props.compact ? `${props.amount.length > 12 ? "text-base" : "text-xl"} md:text-2xl xl:text-3xl` : "text-3xl";
    return (
        <CardSkeleton>
            {props.icon}
            <div className="flex flex-col items-start gap-1 mt-4 md:mt-6">
                <span className="text-sm text-neutral-600">{props.label}</span>
                <span className={`${size} font-[600] whitespace-nowrap tabular-nums`}>{props.amount}</span>
                {props.children}
            </div>
        </CardSkeleton>
    );
}

// The bar chart's values as text. Visible on phones (no chart there), for screen readers only on desktop.
function MonthTotalsTable(props: { data: BarChartRow[], className?: string }) {
    return (
        <table className={`w-full text-xs ${props.className ?? ""}`}>
            <caption className="sr-only">Entradas e despesas por mês</caption>
            <thead>
                <tr className="text-neutral-600">
                    <th scope="col" className="py-1.5 text-left font-[400]">Mês</th>
                    <th scope="col" className="py-1.5 text-right font-[400]">Entradas</th>
                    <th scope="col" className="py-1.5 text-right font-[400]">Despesas</th>
                </tr>
            </thead>
            <tbody>
                {props.data.map(row => (
                    <tr key={row.name} className={`border-t-1 border-slate-200 ${row.partial ? "text-neutral-600" : ""}`}>
                        <th scope="row" className="py-2 text-left font-[500]">
                            {row.name}
                            {row.partial ? <span className="block text-[11px] font-[400] text-neutral-600">até agora</span> : null}
                        </th>
                        <td className="py-2 text-right whitespace-nowrap tabular-nums text-green-700">{`+${formatMoney(String(row.income))}`}</td>
                        <td className="py-2 pl-3 text-right whitespace-nowrap tabular-nums text-red-600">{`-${formatMoney(String(row.expense))}`}</td>
                    </tr>
                ))}
            </tbody>
        </table>
    );
}

// Card title + one line, fixed at 48px so the skeleton header has the same height.
function DashboardCardHeader(props: { title: string, description: string }) {
    return (
        <div className="flex flex-col h-12 mb-3 min-w-0">
            <span className="text-lg/6 font-[700] truncate">{props.title}</span>
            <span className="text-xs/[18px] text-neutral-600 truncate">{props.description}</span>
        </div>
    );
}

type BarListRowProps = {
    name: string
    cents: number
    totalCents: number
    dotColor?: string // Category color with "#": identity only, the name is next to it
    barColor?: string // Category color with "#" for the bar; not set = brand
    children?: React.ReactNode // Lines under the row (the card invoices under Crédito)
}

// One 44px row: name and amount, then a bar (category color, else brand) with the share at its end. The share sits on the bar line
// (not next to the amount) so the name keeps room in the narrow desktop column (about 150px at 1024px).
// The bar repeats the text, so it is aria-hidden.
function BarListRow(props: BarListRowProps) {
    // Display only (float is fine for a width); the money is the formatted text.
    const width = props.totalCents > 0 ? Math.min(100, props.cents * 100 / props.totalCents) : 0;
    return (
        <li>
            <div className="flex flex-col justify-center gap-1 h-11">
                <div className="flex justify-between items-center gap-3 text-[13px]">
                    <span className="flex items-center gap-2 min-w-0">
                        {props.dotColor ? <span aria-hidden="true" className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: props.dotColor }} /> : null}
                        <span className="truncate" title={props.name}>{props.name}</span>
                    </span>
                    <span className="shrink-0 whitespace-nowrap tabular-nums font-[600]">{formatMoney(String(props.cents))}</span>
                </div>
                <div className="flex items-center gap-2">
                    <div aria-hidden="true" className="flex-1 h-1.5 rounded-full bg-neutral-100 overflow-hidden">
                        <div className={`h-full rounded-full ${props.barColor ? "" : "bg-brand"}`} style={{ width: `${width}%`, backgroundColor: props.barColor }} />
                    </div>
                    <span className="shrink-0 w-12 text-right whitespace-nowrap tabular-nums text-xs/4 text-neutral-600">{formatShare(props.cents, props.totalCents)}</span>
                </div>
            </div>
            {props.children}
        </li>
    );
}

function NoExpenses(props: { monthName: string }) {
    return <p className="py-4 text-sm text-neutral-600">{`Nenhuma despesa registrada em ${props.monthName}`}</p>;
}

function CategoriesCard(props: { expensesSummarized: ExpenseSummarized | undefined, monthName: string }) {
    const { rows, totalCents } = getCategoryRows(props.expensesSummarized);
    return (
        <CardSkeleton>
            <DashboardCardHeader title="Despesas por categoria" description={`Distribuição dos gastos de ${props.monthName}`} />
            {rows.length === 0 || totalCents === 0 ?
                <NoExpenses monthName={props.monthName} />
                :
                <>
                    <ul>
                        {rows.map(row => <BarListRow key={row.key} name={row.name} cents={row.cents} totalCents={totalCents} dotColor={row.color} barColor={row.color} />)}
                    </ul>
                    <div className="flex justify-between items-center gap-3 h-[42px] mt-2 pt-3 border-t-1 border-slate-200 text-[13px]">
                        <span className="text-neutral-600">Total</span>
                        <span className="whitespace-nowrap tabular-nums font-[700]">{formatMoney(String(totalCents))}</span>
                    </div>
                </>
            }
        </CardSkeleton>
    );
}

// "Nubank" may be cut ("…"), the "•••• 4821" never is. Same format as cardLabel().
// Second line wraps (amount under the date) in the narrow desktop column instead of hiding the card name.
function InvoiceLine(props: { invoice: InvoiceRow }) {
    const { card, dueDate, cents } = props.invoice;
    return (
        <li className="flex flex-col justify-center min-h-10 py-0.5">
            <span className="flex items-center gap-1 min-w-0 text-[13px] font-[500]" title={card ? cardLabel(card) : undefined}>
                <CreditCard size={13} className="shrink-0" aria-hidden="true" />
                <span className="truncate">{card ? card.title : "Cartão não informado"}</span>
                {card?.lastFourDigits ? <span className="shrink-0 whitespace-nowrap">{`•••• ${card.lastFourDigits}`}</span> : null}
            </span>
            <span className="flex flex-wrap justify-between gap-x-3 text-xs">
                <span className="text-neutral-600">Vencimento em <span className="whitespace-nowrap">{shortDay(dueDate)}</span></span>
                <span className="whitespace-nowrap tabular-nums font-[600]">{formatMoney(String(cents))}</span>
            </span>
        </li>
    );
}

function PaymentMethodsCard(props: { expenses: Expense[] | undefined, monthName: string }) {
    const { methods, invoiceRows, totalCents } = getPaymentRows(props.expenses);
    return (
        <CardSkeleton>
            <DashboardCardHeader title="Formas de pagamento" description={`Despesas de ${props.monthName}, pela data de vencimento`} />
            {methods.length === 0 ?
                <NoExpenses monthName={props.monthName} />
                :
                <ul>
                    {methods.map(method => (
                        <BarListRow key={method.paymentMethod} name={PAYMENT_METHOD_MAP[method.paymentMethod]} cents={method.cents} totalCents={totalCents}>
                            {method.paymentMethod === "CREDIT" && invoiceRows.length ?
                                <ul aria-label="Faturas dos cartões" className="mt-0.5 mb-1 ml-[18px] pl-3 border-l-2 border-slate-200">
                                    {invoiceRows.map(invoice => <InvoiceLine key={invoice.key} invoice={invoice} />)}
                                </ul>
                                : null}
                        </BarListRow>
                    ))}
                </ul>
            }
        </CardSkeleton>
    );
}

function HeaderSkeleton() {
    return (
        <div className="flex flex-col gap-2 h-12 mb-3 pt-[3px]">
            <LoadingSkeleton className="h-[18px] w-full max-w-44 rounded-lg" />
            <LoadingSkeleton className="h-3 w-full max-w-28 rounded-lg" />
        </div>
    );
}

function BarRowSkeleton() {
    return (
        <div className="flex flex-col justify-center gap-2 h-11">
            <div className="flex justify-between gap-3">
                <LoadingSkeleton className="h-3 w-2/5 rounded-lg" />
                <LoadingSkeleton className="h-3 w-1/4 rounded-lg" />
            </div>
            <div className="flex items-center gap-2">
                <LoadingSkeleton className="flex-1 h-1.5 rounded-full" />
                <LoadingSkeleton className="w-10 h-2.5 rounded-lg" />
            </div>
        </div>
    );
}

// Same columns, phone order (order-*) and card heights as the loaded page (fixed headers, rows and chart),
// so nothing jumps when the data arrives.
function DashboardSkeleton() {
    return (
        <>
            {[0, 1, 2].map(index => (
                <div key={`dashboard-card-skeleton-${index}`} className={index === 0 ? "col-span-2 order-1 md:order-none" : `col-span-1 md:col-span-2 ${index === 1 ? "order-2" : "order-3"} md:order-none`}>
                    <CardSkeleton>
                        <LoadingSkeleton className="size-10 rounded-full" />
                        {/* w-full + max-w: never wider than a half-width phone card. Line boxes as tall as KpiCard's
                            label (20px), amount (36px, 28px half width on phones) and comparison (16px; usually 2 lines
                            in a half-width phone card). */}
                        <div className="flex flex-col gap-1 mt-4 md:mt-6">
                            <div className="flex items-center h-5"><LoadingSkeleton className="h-3 w-full max-w-28 rounded-lg" /></div>
                            <div className={`flex items-center ${index === 0 ? "h-9" : "h-7 md:h-9"}`}><LoadingSkeleton className="h-6 md:h-8 w-full max-w-40 rounded-lg" /></div>
                            <div className={`flex items-center ${index === 0 ? "h-4" : "h-8 md:h-4"}`}><LoadingSkeleton className="h-3 w-full max-w-36 rounded-lg" /></div>
                        </div>
                    </CardSkeleton>
                </div>
            ))}

            <div className={LEFT_COLUMN}>
                <div className="col-span-2 order-4 md:order-none">
                    <CardSkeleton padding={{ left: 0, right: 0, bottom: 0 }}>
                        <div className="px-6">
                            <HeaderSkeleton />
                        </div>
                        {[0, 1, 2, 3, 4, 5].map(index => (
                            <div
                                key={`dashboard-table-skeleton-${index}`}
                                className="flex justify-between items-center gap-3 h-[100px] md:h-[65px] px-6 border-t-1 border-slate-200"
                            >
                                <div className="flex flex-1 gap-2 items-center min-w-0">
                                    <LoadingSkeleton className="size-10 shrink-0 rounded-full" />
                                    <div className="flex flex-col flex-1 gap-2">
                                        <LoadingSkeleton className="h-3.5 w-2/5 rounded-lg" />
                                        <LoadingSkeleton className="h-3 w-3/5 rounded-lg" />
                                    </div>
                                </div>
                                <LoadingSkeleton className="h-3.5 w-18 shrink-0 rounded-lg" />
                            </div>
                        ))}
                    </CardSkeleton>
                </div>

                <div className="hidden md:block">
                    <CardSkeleton>
                        <HeaderSkeleton />
                        <LoadingSkeleton className={`${BAR_CHART_HEIGHT_CLASS} w-full rounded-xl`} />
                        {/* The "até agora" note line, kept empty */}
                        <div className="h-[18px] mt-2" />
                    </CardSkeleton>
                </div>
            </div>

            <div className={RIGHT_COLUMN}>
                <div className="col-span-2 order-5 md:order-none">
                    <CardSkeleton>
                        <HeaderSkeleton />
                        {Array.from({ length: CATEGORY_ROWS }, (_, index) => <BarRowSkeleton key={`dashboard-category-skeleton-${index}`} />)}
                        <div className="flex justify-between items-center gap-3 h-[42px] mt-2 pt-3 border-t-1 border-slate-200">
                            <LoadingSkeleton className="h-3 w-12 rounded-lg" />
                            <LoadingSkeleton className="h-3 w-24 rounded-lg" />
                        </div>
                    </CardSkeleton>
                </div>

                <div className="col-span-2 order-6 md:order-none">
                    <CardSkeleton>
                        <HeaderSkeleton />
                        <BarRowSkeleton />
                        {/* Two card invoices: the usual case. The real count varies; this is the last card of its column. */}
                        <div className="mt-0.5 mb-1 ml-[18px] pl-3 border-l-2 border-slate-200">
                            {[0, 1].map(index => (
                                <div key={`dashboard-invoice-skeleton-${index}`} className="flex flex-col justify-center gap-1.5 h-10">
                                    <LoadingSkeleton className="h-3 w-3/5 rounded-lg" />
                                    <div className="flex justify-between gap-3">
                                        <LoadingSkeleton className="h-2.5 w-2/5 rounded-lg" />
                                        <LoadingSkeleton className="h-2.5 w-16 rounded-lg" />
                                    </div>
                                </div>
                            ))}
                        </div>
                        <BarRowSkeleton />
                        <BarRowSkeleton />
                    </CardSkeleton>
                </div>
            </div>

            {/* Phones: the months table (the bar chart is desktop only) */}
            <div className="col-span-2 order-7 md:hidden">
                <CardSkeleton>
                    <div className="flex flex-col gap-2 mb-4">
                        <LoadingSkeleton className="h-5 w-44 rounded-lg" />
                        <LoadingSkeleton className="h-3 w-32 rounded-lg" />
                    </div>
                    <div className="flex flex-col gap-3">
                        {[0, 1, 2, 3, 4].map(index => (
                            <LoadingSkeleton key={`dashboard-months-line-${index}`} className="h-4 w-full rounded-lg" />
                        ))}
                    </div>
                </CardSkeleton>
            </div>
        </>
    );
}

export default function Main() {
    const authContext = useAuth();
    const { addToast } = useToast();

    const { currentDate } = useDate();
    // Opened from the empty month: the first expense or income of the month.
    const [addModal, setAddModal] = useState<"expense" | "income">();

    function handleAdded() {
        setAddModal(undefined);
        queryClient.invalidateQueries({ queryKey: ['expenses'] });
        queryClient.invalidateQueries({ queryKey: ['expensesSummarized'] });
        queryClient.invalidateQueries({ queryKey: ['incomes'] });
        queryClient.invalidateQueries({ queryKey: ['carryover'] });
    }

    const expensesSummarizedQuery = useQuery(expensesSummarizedByMonthQuery(currentDate));
    const expensesQueries = useQueries({
        queries: [
            expensesByMonthQuery(getMonthOffset(currentDate, -2)),
            expensesByMonthQuery(getMonthOffset(currentDate, -1)),
            expensesByMonthQuery(currentDate),
            expensesByMonthQuery(getMonthOffset(currentDate, 1)),
            expensesByMonthQuery(getMonthOffset(currentDate, 2))
        ]
    });
    const incomesQueries = useQueries({
        queries: [
            incomesByMonthQuery(getMonthOffset(currentDate, -2)),
            incomesByMonthQuery(getMonthOffset(currentDate, -1)),
            incomesByMonthQuery(currentDate),
            incomesByMonthQuery(getMonthOffset(currentDate, 1)),
            incomesByMonthQuery(getMonthOffset(currentDate, 2))
        ]
    });

    const carryoverQuery = useQuery(carryoverByMonthQuery(currentDate));

    const isLoading =
        carryoverQuery.isPending ||
        expensesSummarizedQuery.isPending ||
        expensesQueries.some(query => query.isPending) ||
        incomesQueries.some(query => query.isPending);

    const data = {
        incomes: incomesQueries[2].data,
        // Totals per month in integer cents: no float rounding.
        incomesTotalCents: incomesQueries.map(query => {
            const incomes = query.data;

            if (incomes) return incomes.reduce((acc, income) => acc + amountToCents(income.amount), 0);
            return 0;
        }),
        expenses: expensesQueries[2].data,
        expensesTotalCents: expensesQueries.map(query => {
            const expenses = query.data;

            if (expenses) return expenses.reduce((acc, expense) => acc + amountToCents(expense.amount), 0);
            return 0;
        }),
        expensesSummarized: expensesSummarizedQuery.data,
        // What was left in the previous months (never negative). 0 while unavailable: the card then says so.
        carryoverCents: carryoverQuery.data ? amountToCents(carryoverQuery.data.carryover) : 0
    }

    // A failed load must not look like an empty month: the user could think the data is gone.
    // The carryover is left out: its card already says when it could not be computed.
    const failedQueries = [expensesSummarizedQuery, ...expensesQueries, ...incomesQueries].filter(query => query.isError);
    const isRetrying = failedQueries.some(query => query.isFetching);

    function retryFailedQueries() {
        failedQueries.forEach(query => query.refetch());
    }

    const incomeTotalCents = data.incomesTotalCents[2];
    const expenseTotalCents = data.expensesTotalCents[2];
    const previousMonthName = getMonthOffset(currentDate, -1).toLocaleDateString("pt-BR", { month: "long" });

    const tableData = getExpenseTableData(data.expenses);
    const incomesVsExpensesBarChartData = getIncomesVsExpensesBarChartData(new Date(currentDate), data.expensesTotalCents, data.incomesTotalCents);

    const hasMonthData = Boolean(data.incomes?.length || data.expenses?.length);

    function handleExportReport() {
        try {
            const rows = getMonthReportRows(data.incomes, data.expenses);
            downloadCsv(`relatorio-${getMonthAndYearString(currentDate)}.csv`, toCsv(rows));
            addToast("Relatório exportado!", "success");
        } catch (error) {
            console.error("[handleExportReport]: ", error);
            addToast("Falha ao exportar o relatório!", "error");
        }
    }

    function handleGreeting() {
        const now = new Date();

        if (now.getHours() < 12) return "Bom dia";
        if (now.getHours() < 18) return "Boa tarde";
        return "Boa noite";
    }

    // Balance vs. the previous month, in reais: a percentage of a balance near zero or negative means nothing.
    function getBalanceComparison() {
        const diffCents = (incomeTotalCents - expenseTotalCents) - (data.incomesTotalCents[1] - data.expensesTotalCents[1]);
        if (diffCents === 0) return `Igual a ${previousMonthName}`;
        return `${formatMoney(String(Math.abs(diffCents)))} ${diffCents > 0 ? "a mais" : "a menos"} que ${previousMonthName}`;
    }

    // Integer cents. formatMoney drops the sign, so it is added back here.
    function getBalance(incomeCents: number, expenseCents: number) {
        const formatted = formatMoney(String(Math.abs(incomeCents - expenseCents)));

        return incomeCents >= expenseCents ? formatted : `-${formatted}`;
    }

    const monthName = currentDate.toLocaleDateString("pt-BR", { month: "long" });
    const barChartDescription = `De ${incomesVsExpensesBarChartData[0].name} a ${incomesVsExpensesBarChartData[incomesVsExpensesBarChartData.length - 1].name}`;
    // Export only with the whole month loaded: with data missing, the report would be incomplete.
    const canExport = !isLoading && failedQueries.length === 0 && hasMonthData;

    return (
        <div className="flex flex-col items-center w-full">
            {addModal === "expense" ? <AddOrEditExpenseModal onClose={() => setAddModal(undefined)} onSuccess={handleAdded} /> : null}
            {addModal === "income" ? <AddOrEditIncomeModal onClose={() => setAddModal(undefined)} onSuccess={handleAdded} /> : null}

            <div className="w-full flex justify-between items-start md:items-end gap-3 mb-4">
                <div className="flex flex-col min-w-0">
                    <span className="text-2xl md:text-3xl font-[600] flex flex-wrap">
                        {handleGreeting()}, { authContext.user?.name ? `${authContext.user?.name?.split(" ")[0]}` : <LoadingSkeleton className="h-6 w-32 rounded-full mt-1 ml-2" /> }
                    </span>
                    <span className="text-sm/6 text-neutral-600">
                        {`Este é o seu retrato financeiro em ${currentDate.toLocaleDateString("pt-BR", { month: "long", year: "numeric" })}.`}
                    </span>
                </div>

                {/* Outline: the sidebar "Adicionar despesa" is the one filled button. Hidden on the error screen.
                    Computers only: the CSV export is not offered on phones. */}
                <div className={failedQueries.length > 0 ? "hidden" : "hidden md:block w-[180px] shrink-0"}>
                    <Button variant="outline" onClick={handleExportReport} disabled={!canExport}>
                        <Download size={16} />
                        Exportar relatório
                    </Button>
                </div>

            </div>
            {/* Phones: 2 columns (Entradas | Despesas side by side), everything else full width, in the order
                people ask: Saldo, Entradas/Despesas, Últimas despesas, categorias, forma de pagamento, meses.
                From md: the KPI row, then two independent columns (LEFT_COLUMN, RIGHT_COLUMN; order classes reset). */}
            <div className="grid grid-cols-2 md:grid-cols-6 gap-4 md:gap-6 w-full">
                {
                    isLoading ?
                        <DashboardSkeleton />
                        :
                        failedQueries.length > 0 ?
                            <div className="col-span-full">
                                <CardSkeleton>
                                    <div className="flex flex-col gap-4 justify-center items-center py-12">
                                        <span className="text-lg font-[600] text-center">Não foi possível carregar o painel</span>
                                        <span className="text-sm text-center text-neutral-600">Seus dados estão salvos. Verifique sua conexão e tente de novo.</span>
                                        <div className="w-max">
                                            <Button variant="secondary" onClick={retryFailedQueries} disabled={isRetrying}>
                                                {isRetrying ? "Carregando..." : "Tentar novamente"}
                                            </Button>
                                        </div>
                                    </div>
                                </CardSkeleton>
                            </div>
                        :
                        data.incomes?.length || data.expenses?.length ?
                            <>
                                {/* Saldo first: the number families care about. This month only; the carryover is explained below it. */}
                                <div className="col-span-2 order-1 md:order-none">
                                    <KpiCard
                                        icon={<div className="bg-brand/10 size-10 rounded-full flex justify-center items-center"><Wallet size={20} className="text-brand" /></div>}
                                        label="Saldo do mês"
                                        amount={getBalance(incomeTotalCents, expenseTotalCents)}
                                    >
                                        <span className="text-xs text-neutral-600">{getBalanceComparison()}</span>
                                        {carryoverQuery.isError ?
                                            <span className="text-xs text-neutral-600">Não foi possível calcular o saldo anterior.</span>
                                            : data.carryoverCents > 0 &&
                                            <div className="flex flex-col text-xs text-neutral-600">
                                                <span>{`+ ${formatMoney(String(data.carryoverCents))} que sobrou de ${previousMonthName}`}</span>
                                                <span className="font-[600] text-ink">{`= ${getBalance(incomeTotalCents + data.carryoverCents, expenseTotalCents)} disponível`}</span>
                                            </div>
                                        }
                                    </KpiCard>
                                </div>

                                <div className="col-span-1 md:col-span-2 order-2 md:order-none">
                                    <KpiCard
                                        compact
                                        icon={<div className="bg-green-100 size-10 rounded-full flex justify-center items-center"><TrendingUp size={20} className="text-green-900" /></div>}
                                        label="Entradas"
                                        amount={formatMoney(String(incomeTotalCents))}
                                    >
                                        <Comparison previousCents={data.incomesTotalCents[1]} currentCents={incomeTotalCents} monthName={previousMonthName} />
                                    </KpiCard>
                                </div>

                                <div className="col-span-1 md:col-span-2 order-3 md:order-none">
                                    <KpiCard
                                        compact
                                        icon={<div className="bg-red-100 size-10 rounded-full flex justify-center items-center"><TrendingDown size={20} className="text-red-900" /></div>}
                                        label="Despesas"
                                        amount={formatMoney(String(expenseTotalCents))}
                                    >
                                        <Comparison previousCents={data.expensesTotalCents[1]} currentCents={expenseTotalCents} monthName={previousMonthName} />
                                    </KpiCard>
                                </div>

                                <div className={LEFT_COLUMN}>
                                    <div className="col-span-2 order-4 md:order-none">
                                        {/* No bottom padding: the rows have fixed heights and the last one ends the card. */}
                                        <CardSkeleton padding={{ left: 0, right: 0, bottom: 0 }}>
                                            {tableData ?
                                                <BasicTable
                                                    caption={{
                                                        title: "Últimas despesas",
                                                        description: `Lançadas por último em ${monthName}`,
                                                        action: <Link to="/expenses" className="flex items-center h-11 md:h-auto -my-3 md:my-0 text-sm text-brand font-[600] whitespace-nowrap hover:underline">Ver todas</Link>
                                                    }}
                                                    data={tableData}
                                                />
                                                : null
                                            }
                                        </CardSkeleton>
                                    </div>

                                    {/* Desktop chart. Its values are in a table for screen readers (visible on phones, below). */}
                                    <div className="hidden md:block">
                                        <CardSkeleton>
                                            <ExpensesVsIncomesBarChart
                                                data={incomesVsExpensesBarChartData}
                                                legend={{ title: "Entradas vs Despesas", description: barChartDescription, showChartLegend: true }}
                                                height={BAR_CHART_HEIGHT}
                                                barGap={8}
                                                hidden
                                            />
                                            {/* sr-only on a wrapper: a <table> ignores the 1px width of sr-only and made the whole page scroll sideways. */}
                                            <div className="sr-only">
                                                <MonthTotalsTable data={incomesVsExpensesBarChartData} />
                                            </div>
                                        </CardSkeleton>
                                    </div>
                                </div>

                                <div className={RIGHT_COLUMN}>
                                    <div className="col-span-2 order-5 md:order-none">
                                        <CategoriesCard expensesSummarized={data.expensesSummarized} monthName={monthName} />
                                    </div>

                                    <div className="col-span-2 order-6 md:order-none">
                                        <PaymentMethodsCard expenses={data.expenses} monthName={monthName} />
                                    </div>
                                </div>

                                {/* Phones: the months as a short table instead of the chart */}
                                <div className="col-span-2 order-7 md:hidden">
                                    <CardSkeleton>
                                        <div className="flex flex-col mb-2">
                                            <span className="text-lg font-[700]">Entradas vs Despesas</span>
                                            <span className="text-xs text-neutral-600">{barChartDescription}</span>
                                        </div>
                                        <MonthTotalsTable data={incomesVsExpensesBarChartData} />
                                    </CardSkeleton>
                                </div>
                            </>
                            :

                            <div className="col-span-full">
                                <EmptyState
                                    icon={<CalendarOff size={24} />}
                                    title={`Nada lançado em ${currentDate.toLocaleDateString("pt-BR", { month: "long", year: "numeric" })}`}
                                    description="Adicione uma despesa ou entrada, ou troque o mês no topo."
                                    actions={
                                        <div className="flex flex-col sm:flex-row sm:items-center gap-2 w-full sm:w-max">
                                            <Button variant="primary" onClick={() => setAddModal("expense")}><span className="whitespace-nowrap">Adicionar despesa</span></Button>
                                            <Button variant="secondary" onClick={() => setAddModal("income")}><span className="whitespace-nowrap">Adicionar entrada</span></Button>
                                        </div>
                                    }
                                />
                            </div>
                }
            </div>
        </div>
    )
}
