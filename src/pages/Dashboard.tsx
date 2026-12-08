import { CardSkeleton } from '../components/CardSkeleton';
import { EmptyState } from '../components/EmptyState';
import { LoadingSkeleton } from '../components/LoadingSkeleton';
import { ExpensesVsIncomesBarChart } from '../components/charts/BarChart';
import type { Expense, ExpenseSummarized } from '../api/types/expense';
import type { Income } from '../api/types/income';
import { cardLabel } from '../api/types/card';
import { amountToCents, centsToAmountString, formatMoney, formatShare, getMonthAndYearString, getMonthOffset, PAYMENT_METHOD_MAP, UNCATEGORIZED_COLOR, UNCATEGORIZED_TITLE } from '../utils';
import { downloadCsv, toCsv } from '../csv';
import { useToast } from '../hooks/useToast';
import { ArrowDownRight, ArrowUpRight, CalendarOff, Download, Minus, TrendingDown, TrendingUp, Wallet } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { CustomPieChart } from '../components/charts/PieChart';
import { PaymentMethodBar } from '../components/charts/PaymentMethodBar';
import { DropdownMenu } from '../components/DropdownMenu';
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

// Latest added first. Sorts a copy: the array is the TanStack Query cache, shared with other pages.
// Meta line like on Despesas: "Mercado · 2 de dez. · Crédito · Nubank •••• 4821 · vence 10 de dez."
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
                    // CREDIT: the card says it (shorter than "Crédito · Nubank •••• 4821"), and when its invoice is due.
                    expense.card ? cardLabel(expense.card) : PAYMENT_METHOD_MAP[expense.paymentMethod],
                    ...(sameDay ? [] : [`vence ${shortDay(expense.dueDate)}`])
                ],
                valueCents: amountToCents(expense.amount)
            }
        });
}

function getExpensesByCategoryPieData(expensesSummarized: ExpenseSummarized | undefined) {
    const data: {
        value: number,
        fill: string,
        name: string
    }[] = [];

    expensesSummarized?.summarizedByCategory.forEach(item => {
        data.push({
            value: amountToCents(item._sum.amount),
            fill: "#" + (item.categoryColor ?? UNCATEGORIZED_COLOR),
            name: item.categoryTitle ?? UNCATEGORIZED_TITLE
        });
    });

    return data;
}

function getExpensesByPaymentMethod(expensesSummarized: ExpenseSummarized | undefined) {
    return (expensesSummarized?.summarizedByPaymentMethod ?? []).map(item => ({
        paymentMethod: item.paymentMethod,
        value: amountToCents(item._sum.amount)
    }));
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

// Same shape and the same phone order (order-*) as the loaded page, so nothing jumps when the data arrives.
function DashboardSkeleton() {
    return (
        <>
            {[0, 1, 2].map(index => (
                <div key={`dashboard-card-skeleton-${index}`} className={index === 0 ? "col-span-2 order-1 md:order-none" : `col-span-1 md:col-span-2 ${index === 1 ? "order-2" : "order-3"} md:order-none`}>
                    <CardSkeleton>
                        <LoadingSkeleton className="size-10 rounded-full" />
                        {/* w-full + max-w: never wider than a half-width phone card */}
                        <div className="flex flex-col gap-2 mt-4 md:mt-6">
                            <LoadingSkeleton className="h-3 w-full max-w-28 rounded-lg" />
                            <LoadingSkeleton className="h-8 w-full max-w-40 rounded-lg" />
                            <LoadingSkeleton className="h-3 w-full max-w-36 rounded-lg" />
                        </div>
                    </CardSkeleton>
                </div>
            ))}

            <div className="hidden md:block md:col-span-4">
                <CardSkeleton>
                    <div className="flex flex-col gap-2 mb-4">
                        <LoadingSkeleton className="h-5 w-48 rounded-lg" />
                        <LoadingSkeleton className="h-3 w-36 rounded-lg" />
                    </div>
                    <LoadingSkeleton className="h-60 w-full rounded-xl" />
                </CardSkeleton>
            </div>

            <div className="col-span-2 order-5 md:order-none">
                <CardSkeleton>
                    <div className="flex flex-col gap-2 mb-4">
                        <LoadingSkeleton className="h-5 w-40 rounded-lg" />
                        <LoadingSkeleton className="h-3 w-28 rounded-lg" />
                    </div>
                    <LoadingSkeleton className="size-40 rounded-full mx-auto mb-4" />
                    <div className="flex flex-col gap-2">
                        {[0, 1, 2].map(index => (
                            <LoadingSkeleton key={`dashboard-pie-line-${index}`} className="h-3 w-full rounded-lg" />
                        ))}
                    </div>
                </CardSkeleton>
            </div>

            <div className="col-span-2 md:col-span-4 order-4 md:order-none">
                <CardSkeleton padding={{ left: 0, right: 0 }}>
                    <div className="flex flex-col gap-2 px-6 mb-3">
                        <LoadingSkeleton className="h-5 w-40 rounded-lg" />
                        <LoadingSkeleton className="h-3 w-56 rounded-lg" />
                    </div>

                    {[0, 1, 2, 3, 4, 5].map(index => (
                        <div
                            key={`dashboard-table-skeleton-${index}`}
                            className="flex justify-between items-center py-3 px-6 border-b-1 border-slate-200 last:border-0"
                        >
                            <div className="flex gap-2 items-center">
                                <LoadingSkeleton className="size-10 rounded-full" />
                                <div className="flex flex-col gap-2">
                                    <LoadingSkeleton className="h-4 w-32 rounded-lg" />
                                    <LoadingSkeleton className="h-3 w-48 rounded-lg" />
                                </div>
                            </div>
                            <LoadingSkeleton className="h-4 w-20 rounded-lg" />
                        </div>
                    ))}
                </CardSkeleton>
            </div>

            <div className="col-span-2 order-6 md:order-none">
                <CardSkeleton>
                    <div className="flex flex-col gap-2 mb-4">
                        <LoadingSkeleton className="h-5 w-48 rounded-lg" />
                        <LoadingSkeleton className="h-3 w-28 rounded-lg" />
                    </div>
                    <LoadingSkeleton className="h-3 w-full rounded-full mb-4" />
                    <div className="flex flex-col gap-2">
                        {[0, 1, 2].map(index => (
                            <LoadingSkeleton key={`dashboard-pie2-line-${index}`} className="h-3 w-full rounded-lg" />
                        ))}
                    </div>
                </CardSkeleton>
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
    const expensesByCategoryPieData = getExpensesByCategoryPieData(data.expensesSummarized);
    const expensesByPaymentMethod = getExpensesByPaymentMethod(data.expensesSummarized);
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

                {/* Outline: the sidebar "Adicionar despesa" is the one filled button. Hidden on the error screen. */}
                <div className={failedQueries.length > 0 ? "hidden" : "hidden md:block w-[180px] shrink-0"}>
                    <Button variant="outline" onClick={handleExportReport} disabled={!canExport}>
                        <Download size={16} />
                        Exportar relatório
                    </Button>
                </div>

                {/* Phones: no room for a second button in the header, so the export lives in a "⋯" menu. */}
                {canExport ?
                    <div className="md:hidden shrink-0">
                        <DropdownMenu
                            label="Mais opções do painel"
                            items={[{ label: "Exportar relatório (CSV)", icon: <Download size={16} />, onSelect: handleExportReport }]}
                        />
                    </div>
                    : null}
            </div>
            {/* Phones: 2 columns (Entradas | Despesas side by side), everything else full width, in the order
                people ask: Saldo, Entradas/Despesas, Últimas despesas, categorias, forma de pagamento, meses.
                From md: the 6-column grid in source order (order classes reset). */}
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

                                {/* Desktop chart. Its values are in a table for screen readers (visible on phones, below). */}
                                <div className="hidden md:block md:col-span-4">
                                    <CardSkeleton>
                                        <ExpensesVsIncomesBarChart
                                            data={incomesVsExpensesBarChartData}
                                            legend={{ title: "Entradas vs Despesas", description: barChartDescription, showChartLegend: true }}
                                            aspectRatio={2.5}
                                            barGap={8}
                                            hidden
                                        />
                                        {/* sr-only on a wrapper: a <table> ignores the 1px width of sr-only and made the whole page scroll sideways. */}
                                        <div className="sr-only">
                                            <MonthTotalsTable data={incomesVsExpensesBarChartData} />
                                        </div>
                                    </CardSkeleton>
                                </div>

                                <div className="col-span-2 order-5 md:order-none">
                                    <CardSkeleton>
                                        <CustomPieChart
                                            data={expensesByCategoryPieData}
                                            caption={{ title: "Despesas por categoria", description: `Mês de ${monthName}`, maxItems: 4 }}
                                        />
                                    </CardSkeleton>
                                </div>

                                <div className="col-span-2 md:col-span-4 order-4 md:order-none">
                                    <CardSkeleton padding={{ left: 0, right: 0 }}>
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

                                <div className="col-span-2 order-6 md:order-none">
                                    <CardSkeleton>
                                        <PaymentMethodBar
                                            data={expensesByPaymentMethod}
                                            title="Despesas por forma de pagamento"
                                            description={`Mês de ${monthName}`}
                                        />
                                    </CardSkeleton>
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
