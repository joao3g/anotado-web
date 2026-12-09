import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Cell } from 'recharts';
import { formatMoney } from '../../utils';
import { Circle } from 'lucide-react';

type ExpensesVsIncomesBarChartProps = {
    data: {
        name: string
        // Integer cents: no float math on money.
        expense: number
        income: number
        // A month after the current one: only what is already registered (installments, recurrences).
        // Drawn faded, so a low total is not read as "we will spend almost nothing".
        partial?: boolean
    }[],
    legend?: {
        title: string
        description?: string
        showChartLegend: boolean
    }
    aspectRatio?: number
    // Fixed chart height in px (wins over aspectRatio): a page skeleton can then use the same number.
    height?: number
    hidden?: boolean // aria-hidden: when the same values are on the page as text
    barGap?: number
}

export function ExpensesVsIncomesBarChart(props: ExpensesVsIncomesBarChartProps) {
    const expenseColor = "#DE2A32";
    const incomeColor = "#009A4D";

    // "Janeiro e Fevereiro: até agora (só o que já foi lançado)."
    const partialMonths = props.data.filter(entry => entry.partial).map(entry => entry.name);
    const partialNote = partialMonths.length ?
        `${partialMonths.length === 1 ? partialMonths[0] : `${partialMonths.slice(0, -1).join(", ")} e ${partialMonths.at(-1)}`}: até agora (só o que já foi lançado).`
        : "";

    const mappedLegend: Record<string, string> = {
        expense: "Despesa",
        income: "Entrada"
    }

    return (
        <div className="flex flex-col w-full">
            {/* Header 48px from sm (title + one line), like the other Dashboard cards and their skeletons. */}
            { props.legend ?
                <div className="flex flex-col gap-2 sm:flex-row sm:justify-between sm:h-12 mb-3">
                    <div className="flex flex-col">
                        <span className="text-lg/6 font-[700]">
                            {props.legend.title}
                        </span>
                        <span className="text-xs/[18px] text-neutral-600">
                            {props.legend.description}
                        </span>
                    </div>

                    { props.legend.showChartLegend ? 
                        <div className="flex gap-3">
                            <div className="flex gap-2 items-center">
                                <Circle size={12} color={incomeColor} fill={incomeColor} />
                                <span className="text-sm font-[300]">Entradas</span>
                            </div>

                            <div className="flex gap-2 items-center">
                                <Circle size={12} color={expenseColor} fill={expenseColor} />
                                <span className="text-sm font-[300]">Despesas</span>
                            </div>
                        </div>
                    : null }
                </div>
                : null }

            {/* Values for screen readers: the page puts them in a table (MonthTotalsTable on the Dashboard). */}
            <div aria-hidden={props.hidden ? true : undefined}>
            <BarChart
                style={props.height ? { width: "100%", height: props.height } : { width: "100%", maxHeight: '70vh', aspectRatio: props.aspectRatio ?? 2 }}
                responsive
                data={props.data}
                barGap={props.barGap ?? 12}
            >
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis
                    dataKey="name"
                    axisLine={false}
                    tickLine={false}
                    tickSize={12}
                    tick={{ fontSize: 12 }}
                />
                <YAxis
                    width="auto"
                    // Axis labels only, short pt-BR form: 150000 cents -> "R$ 1,5 mil".
                    tickFormatter={(value: number) => (value / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL", notation: "compact" })}
                    axisLine={false}
                    tickLine={false}
                    tickSize={12}
                    // tickCount={14}
                    tick={{ fontSize: 12 }}
                />
                <Tooltip
                    contentStyle={{ borderRadius: 10, padding: 12 }}
                    formatter={(value, name) => {
                        if (typeof value === "number" && typeof name === "string") {
                            return [formatMoney(String(value)), mappedLegend[name]];
                        }

                        return [value, name];
                    }}
                    cursor={{ fillOpacity: 0.3 }}
                />
                <Bar dataKey="expense" legendType="circle" fill={expenseColor} barSize={28} radius={[10, 10, 0, 0]}>
                    {props.data.map(entry => <Cell key={`expense-${entry.name}`} fillOpacity={entry.partial ? 0.35 : 1} />)}
                </Bar>
                <Bar dataKey="income" legendType="circle" fill={incomeColor} barSize={28} radius={[10, 10, 0, 0]}>
                    {props.data.map(entry => <Cell key={`income-${entry.name}`} fillOpacity={entry.partial ? 0.35 : 1} />)}
                </Bar>
                {/* <RechartsDevtools /> */}
            </BarChart>
            </div>

            {/* Always rendered: its line is kept even when empty, so the card height does not change between months. */}
            <span className="block min-h-[18px] mt-2 text-xs/[18px] text-neutral-600">{partialNote}</span>
        </div>
    );
};