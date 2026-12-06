import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip } from 'recharts';
import { formatMoney } from '../../utils';
import { Circle } from 'lucide-react';

type ExpensesVsIncomesBarChartProps = {
    data: {
        name: string
        // Integer cents: no float math on money.
        expense: number
        income: number
    }[],
    legend?: {
        title: string
        description?: string
        showChartLegend: boolean
    }
    aspectRatio?: number
    barGap?: number
}

export function ExpensesVsIncomesBarChart(props: ExpensesVsIncomesBarChartProps) {
    const expenseColor = "#DE2A32";
    const incomeColor = "#009A4D";

    const mappedLegend: Record<string, string> = {
        expense: "Despesa",
        income: "Entrada"
    }

    return (
        <div className="flex flex-col gap-4 w-full h-full justify-between">
            { props.legend ?
                <div className="flex flex-col gap-2 sm:flex-row sm:justify-between">
                    <div className="flex flex-col">
                        <span className="text-lg font-[700]">
                            {props.legend.title}
                        </span>
                        <span className="text-xs text-neutral-600">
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

            <BarChart
                style={{ width: "100%", maxHeight: '70vh', aspectRatio: props.aspectRatio ?? 2 }}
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
                <Bar dataKey="expense" legendType="circle" fill={expenseColor} barSize={28} radius={[10, 10, 0, 0]} />
                <Bar dataKey="income" legendType="circle" fill={incomeColor} barSize={28} radius={[10, 10, 0, 0]} />
                {/* <RechartsDevtools /> */}
            </BarChart>
        </div>
    );
};