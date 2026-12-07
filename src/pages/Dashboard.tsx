import { CardSkeleton } from '../components/CardSkeleton';
import { LoadingSkeleton } from '../components/LoadingSkeleton';
import { ExpensesVsIncomesBarChart } from '../components/charts/BarChart';
import type { Expense, ExpenseSummarized } from '../api/types/expense';
import type { Income } from '../api/types/income';
import { cardLabel } from '../api/types/card';
import { amountToCents, centsToAmountString, formatMoney, getMonthAndYearString, getMonthOffset, PAYMENT_METHOD_MAP, PAYMENT_METHOD_TO_COLOR_MAP, UNCATEGORIZED_COLOR, UNCATEGORIZED_TITLE } from '../utils';
import { downloadCsv, toCsv } from '../csv';
import { useToast } from '../hooks/useToast';
import { Badge } from '../components/Badge';
import { ArrowDownRight, ArrowUpRight, CalendarOff, Minus, TrendingDown, TrendingUp, Wallet } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { CustomPieChart } from '../components/charts/PieChart';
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

// Latest added first. Sorts a copy: the array is the TanStack Query cache, shared with other pages.
function getExpenseTableData(expenses: Expense[] | undefined) {
    return expenses && [...expenses]
        .sort((a: Expense, b: Expense) => (new Date(b.createdAt)).getTime() - (new Date(a.createdAt)).getTime())
        .slice(0, 6)
        .map(expense => {
            return {
                title: expense.title,
                color: `#${expense.category?.color ?? UNCATEGORIZED_COLOR}`,
                description: [
                    expense.category?.title ?? UNCATEGORIZED_TITLE,
                    // UTC: the stored date is UTC midnight, so local time (UTC-3) would show the day before.
                    (new Date(expense.transactionDate)).toLocaleDateString("pt-BR", { day: "2-digit", month: "short", timeZone: "UTC" }),
                    PAYMENT_METHOD_MAP[expense.paymentMethod],
                    // CREDIT only: which card the purchase is on, and when its invoice is due (it can be next month).
                    ...(expense.card ? [expense.card.title, `Venc. ${(new Date(expense.dueDate)).toLocaleDateString("pt-BR", { day: "2-digit", month: "short", timeZone: "UTC" })}`] : [])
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

function getExpensesByPaymentMethodPieData(expensesSummarized: ExpenseSummarized | undefined) {
    return expensesSummarized?.summarizedByPaymentMethod.map(item => {
        return {
            value: amountToCents(item._sum.amount),
            fill: "#" + PAYMENT_METHOD_TO_COLOR_MAP[item.paymentMethod],
            name: PAYMENT_METHOD_MAP[item.paymentMethod]
        }
    });
}

function getIncomesVsExpensesBarChartData(startDate: Date, expensesTotalCents: number[], incomesTotalCents: number[]) {
    startDate.setMonth(startDate.getMonth() - 2);

    if (expensesTotalCents.length !== incomesTotalCents.length) throw "expensesTotal and incomesTotal need to have the same size!";

    const data = [];
    for (let index = 0; index < incomesTotalCents.length; index++) {
        data.push({
            name: startDate.toLocaleDateString("pt-BR", { month: "long" })[0].toUpperCase() + startDate.toLocaleDateString("pt-BR", { month: "long" }).slice(1),
            // Integer cents: the chart formats them with formatMoney.
            expense: expensesTotalCents[index],
            income: incomesTotalCents[index]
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

function DashboardSkeleton() {
    return (
        <>
            {[0, 1, 2].map(index => (
                <div key={`dashboard-card-skeleton-${index}`} className="md:col-span-2">
                    <CardSkeleton>
                        <div className="flex justify-between items-center">
                            <LoadingSkeleton className="size-10 rounded-full" />
                            <LoadingSkeleton className="h-6 w-16 rounded-full" />
                        </div>

                        <div className="flex flex-col gap-2 mt-6">
                            <LoadingSkeleton className="h-3 w-28 rounded-lg" />
                            <LoadingSkeleton className="h-8 w-40 rounded-lg" />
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

            <div className="md:col-span-2">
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

            <div className="md:col-span-4">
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

            <div className="md:col-span-2">
                <CardSkeleton>
                    <div className="flex flex-col gap-2 mb-4">
                        <LoadingSkeleton className="h-5 w-48 rounded-lg" />
                        <LoadingSkeleton className="h-3 w-28 rounded-lg" />
                    </div>
                    <LoadingSkeleton className="size-40 rounded-full mx-auto mb-4" />
                    <div className="flex flex-col gap-2">
                        {[0, 1, 2].map(index => (
                            <LoadingSkeleton key={`dashboard-pie2-line-${index}`} className="h-3 w-full rounded-lg" />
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
    const expensesByPaymentMethod = getExpensesByPaymentMethodPieData(data.expensesSummarized);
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

    function getPercentageBetweenValues(a: number, b: number) {
        const diff = Math.abs(a - b);
        // pt-BR format: "12,50%".
        const percent = (diff * 100 / Math.abs(a)).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

        return `${percent}%`;
    }

    // number1 = previous month, number2 = this month (integer cents).
    function renderBadge(number1: number, number2: number, reverseLogic?: boolean) {
        // No previous value (0): a percentage change can't be computed ("Infinity%"), so no badge is shown.
        if (number1 === 0) return null;
        // Above 999%, a percentage says nothing useful (tiny previous value): no badge.
        if (Math.abs(number1 - number2) * 100 / Math.abs(number1) > 999) return null;

        // Same value in both months: neutral badge, no arrow.
        if (number1 === number2) {
            return (
                <Badge variant="default">
                    <div className="flex gap-2" title={`Igual a ${previousMonthName}`} aria-label={`Igual a ${previousMonthName}`}>
                        <Minus size={16} />
                        <span>0,00%</span>
                    </div>
                </Badge>
            );
        }

        const percentage = getPercentageBetweenValues(number1, number2);
        const isPositive = number1 > number2 ? false : true;
        // Says what is compared: the badge alone ("36,18%") left the user guessing.
        const label = `${percentage} ${isPositive ? "a mais" : "a menos"} que ${previousMonthName}`;

        if (isPositive) {
            return (
                <Badge variant={reverseLogic ? "danger" : "success"}>
                    <div className="flex gap-2" title={label} aria-label={label}>
                        <ArrowUpRight size={16} />
                        <span>
                            {percentage}
                        </span>
                    </div>
                </Badge>
            );
        }

        return (
            <Badge variant={reverseLogic ? "success" : "danger"}>
                <div className="flex gap-2" title={label} aria-label={label}>
                    <ArrowDownRight size={16} />
                    <span>
                        {percentage}
                    </span>
                </div>
            </Badge>
        );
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

    return (
        <div className="flex flex-col items-center w-full">
            {addModal === "expense" ? <AddOrEditExpenseModal onClose={() => setAddModal(undefined)} onSuccess={handleAdded} /> : null}
            {addModal === "income" ? <AddOrEditIncomeModal onClose={() => setAddModal(undefined)} onSuccess={handleAdded} /> : null}

            <div className="w-full flex flex-col gap-3 md:flex-row md:justify-between md:items-end mb-4">
                <div className="flex flex-col">
                    <span className="text-2xl md:text-3xl font-[600] flex flex-wrap">
                        {handleGreeting()}, { authContext.user?.name ? `${authContext.user?.name?.split(" ")[0]}` : <LoadingSkeleton className="h-6 w-32 rounded-full mt-1 ml-2" /> }
                    </span>
                    <span className="text-sm/6 text-neutral-600">
                        {`Este é o seu retrato financeiro em ${currentDate.toLocaleDateString("pt-BR", { month: "long", year: "numeric" })}.`}
                    </span>
                </div>

                {/* Hidden on phones (< md), and on the error screen: with data missing, the report would be incomplete. */}
                <div className={`${failedQueries.length > 0 ? "hidden" : "hidden md:flex"} gap-2`}>
                    <div className="w-full md:w-[180px]">
                        <Button variant="secondary" onClick={handleExportReport} disabled={isLoading || !hasMonthData}>Exportar relatório</Button>
                    </div>
                </div>
            </div>
            <div
                className="grid grid-cols-1 md:grid-cols-6 gap-4 md:gap-6 w-full"
            >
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
                                <div className="md:col-span-2">
                                    <CardSkeleton>
                                        <div className="flex justify-between items-center">
                                            <div className="bg-green-100 size-10 rounded-full flex justify-center items-center">
                                                <TrendingUp size={20} className="text-green-900" />
                                            </div>

                                            {renderBadge(data.incomesTotalCents[1], data.incomesTotalCents[2])}
                                        </div>

                                        <div className="flex flex-col justify-between items-start mt-6">
                                            <span className="text-sm text-neutral-600">Entradas</span>
                                            <span className="text-3xl font-[600]">{formatMoney(String(incomeTotalCents))}</span>
                                            {data.incomesTotalCents[1] !== 0 ? <span className="text-xs text-neutral-600 mt-1">{`Comparado a ${previousMonthName}`}</span> : null}
                                        </div>
                                    </CardSkeleton>
                                </div>

                                <div className="md:col-span-2">
                                    <CardSkeleton>
                                        <div className="flex justify-between items-center">
                                            <div className="bg-red-100 size-10 rounded-full flex justify-center items-center">
                                                <TrendingDown size={20} className="text-red-900" />
                                            </div>

                                            {renderBadge(data.expensesTotalCents[1], data.expensesTotalCents[2], true)}
                                        </div>

                                        <div className="flex flex-col justify-between items-start mt-6">
                                            <span className="text-sm text-neutral-600">Despesas</span>
                                            <span className="text-3xl font-[600]">{formatMoney(String(expenseTotalCents))}</span>
                                            {data.expensesTotalCents[1] !== 0 ? <span className="text-xs text-neutral-600 mt-1">{`Comparado a ${previousMonthName}`}</span> : null}
                                        </div>
                                    </CardSkeleton>
                                </div>

                                <div className="md:col-span-2">
                                    <CardSkeleton>
                                        <div className="flex justify-between items-center">
                                            <div className="bg-brand/10 size-10 rounded-full flex justify-center items-center">
                                                <Wallet size={20} className="text-brand" />
                                            </div>
                                        </div>

                                        <div className="flex flex-col justify-between items-start mt-6">
                                            <span className="text-sm text-neutral-600">Saldo do mês</span>
                                            {/* This month only. The carryover is shown apart, below. */}
                                            <span className="text-3xl font-[600]">{getBalance(incomeTotalCents, expenseTotalCents)}</span>
                                            <span className="text-xs text-neutral-600 mt-1">{getBalanceComparison()}</span>
                                            {carryoverQuery.isError ?
                                                <span className="text-xs text-neutral-600 mt-1">Não foi possível calcular o saldo anterior.</span>
                                                : data.carryoverCents > 0 &&
                                                <div className="flex flex-col text-xs text-neutral-600 mt-1">
                                                    <span>{`+ ${formatMoney(String(data.carryoverCents))} que sobrou de ${previousMonthName}`}</span>
                                                    <span>{`= ${getBalance(incomeTotalCents + data.carryoverCents, expenseTotalCents)} disponível`}</span>
                                                </div>
                                            }
                                        </div>
                                    </CardSkeleton>
                                </div>

                                {/* Hidden on phones (< md) */}
                                <div className="hidden md:block md:col-span-4">
                                    <CardSkeleton>
                                        <ExpensesVsIncomesBarChart
                                            data={incomesVsExpensesBarChartData}
                                            legend={{
                                                title: "Entradas vs Despesas",
                                                description: `De ${incomesVsExpensesBarChartData[0].name} a ${incomesVsExpensesBarChartData[incomesVsExpensesBarChartData.length - 1].name}`,
                                                showChartLegend: true
                                            }}
                                            aspectRatio={2.5}
                                            barGap={8}
                                        />
                                    </CardSkeleton>
                                </div>

                                <div className="md:col-span-2">
                                    <CardSkeleton>
                                        <CustomPieChart
                                            data={expensesByCategoryPieData}
                                            caption={{
                                                title: "Despesas por categoria",
                                                description: `Mês de ${currentDate.toLocaleDateString("pt-BR", { month: "long" })}`,
                                                maxItems: 4
                                            }}
                                        />
                                    </CardSkeleton>
                                </div>

                                <div className="md:col-span-4">
                                    <CardSkeleton padding={{ left: 0, right: 0 }}>
                                        {tableData ?
                                            <BasicTable
                                                caption={{
                                                    title: "Últimas transações",
                                                    description: "Últimas despesas lançadas no mês",
                                                    action: <Link to="/expenses" className="text-sm text-brand font-[600] whitespace-nowrap hover:underline">Ver todas</Link>
                                                }}
                                                data={tableData}
                                            />
                                            : null
                                        }
                                    </CardSkeleton>
                                </div>

                                <div className="md:col-span-2">
                                    <CardSkeleton>
                                        {expensesByPaymentMethod ?
                                            <CustomPieChart
                                                data={expensesByPaymentMethod}
                                                caption={{
                                                    title: "Despesas por forma de pagamento",
                                                    description: `Mês de ${currentDate.toLocaleDateString("pt-BR", { month: "long" })}`,
                                                    maxItems: 5
                                                }}
                                            />
                                            : null
                                        }
                                    </CardSkeleton>
                                </div>
                            </>
                            :

                            <div className="col-span-full">
                                <CardSkeleton>
                                    <div className="flex flex-col gap-4 justify-center items-center py-12">
                                        <div className="flex items-center justify-center size-16 bg-neutral-100/60 rounded-full text-neutral-500">
                                            <CalendarOff size={24} />
                                        </div>

                                        <span className="text-lg font-[600] text-center">{`Nada lançado em ${currentDate.toLocaleDateString("pt-BR", { month: "long", year: "numeric" })}`}</span>

                                        <span className="text-sm text-center text-neutral-600">Adicione uma despesa ou entrada, ou troque o mês no topo.</span>

                                        <div className="flex flex-col sm:flex-row sm:items-center gap-2 w-full sm:w-max">
                                            <Button variant="primary" onClick={() => setAddModal("expense")}><span className="whitespace-nowrap">Adicionar despesa</span></Button>
                                            <Button variant="secondary" onClick={() => setAddModal("income")}><span className="whitespace-nowrap">Adicionar entrada</span></Button>
                                        </div>
                                    </div>
                                </CardSkeleton>
                            </div>
                }
            </div>
        </div>
    )
}
