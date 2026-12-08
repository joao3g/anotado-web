import { Pie, PieChart, Tooltip } from 'recharts';
import { formatMoney, formatShare } from '../../utils';
import { Circle } from 'lucide-react';

type CustomPieChartProps = {
    data: {
        name: string
        // Integer cents ("150.90" -> 15090): no float math on money.
        value: number
        fill: string
    }[]
    caption?: {
        title: string
        description?: string
        maxItems?: number // Legend lines; the rest is summed into one "Outros (n)" line
    }
}

const OTHERS_COLOR = "#A3A3A3";

export function CustomPieChart(props: CustomPieChartProps) {
    // Sorts a copy: the caller's array may be shared (e.g. built from the query cache).
    const data = [...props.data].sort((a, b) => b.value - a.value);
    const total = data.reduce((acc, entry) => acc + entry.value, 0);

    // Top items, then one "Outros" line with the rest, so the legend always adds up to the total.
    const maxItems = props.caption?.maxItems ?? data.length;
    const rest = data.length > maxItems ? data.slice(maxItems) : [];
    const legend = [
        ...data.slice(0, rest.length ? maxItems : data.length),
        ...(rest.length ? [{ name: `Outros (${rest.length})`, value: rest.reduce((acc, entry) => acc + entry.value, 0), fill: OTHERS_COLOR }] : [])
    ];

    // Layout: justify-start, so in a tall grid cell the legend stays right under the donut (no big gap between them).
    return (
        <div className="flex flex-col gap-4 items-center w-full h-full justify-start">
            {props.caption ?
                <div className="flex flex-col w-full">
                    <span className="text-lg font-[700]">{props.caption.title}</span>
                    <span className="text-xs text-neutral-600">{props.caption.description}</span>
                </div>
                : null}

            {/* The legend below has every value as text, so the drawing is hidden from screen readers. */}
            <div className="relative w-full max-w-[220px] aspect-square" aria-hidden="true">
                <PieChart style={{ width: '100%', height: '100%' }} responsive>
                    <Pie data={data} dataKey="value" innerRadius="70%" outerRadius="100%" />
                    {/* zIndex: above the "Total" in the hole, which comes later in the page and was painted over it. */}
                    <Tooltip
                        wrapperStyle={{ zIndex: 10 }}
                        contentStyle={{ borderRadius: 10, padding: 12 }}
                        formatter={(value) => typeof value === "number" ? formatMoney(String(value)) : value}
                    />
                </PieChart>
                {/* Total in the hole of the donut. pointer-events-none: the tooltip still works on the ring. */}
                <div className="absolute inset-0 flex flex-col justify-center items-center pointer-events-none">
                    <span className="text-[11px] text-neutral-600">Total</span>
                    <span className="text-sm font-[700] text-ink whitespace-nowrap tabular-nums">{formatMoney(String(total))}</span>
                </div>
            </div>

            {props.caption ?
                <ul className="flex flex-col gap-2 w-full">
                    {legend.map(entry => (
                        <li key={`pie-${entry.name}`} className="flex justify-between items-center gap-3 w-full">
                            <span className="flex gap-2 items-center min-w-0">
                                <Circle size={12} color={entry.fill} fill={entry.fill} className="shrink-0" aria-hidden="true" />
                                <span className="text-xs truncate" title={entry.name}>{entry.name}</span>
                            </span>
                            <span className="text-xs font-semibold whitespace-nowrap tabular-nums">
                                {formatMoney(String(entry.value))}
                                <span className="font-[400] text-neutral-600">{` · ${formatShare(entry.value, total)}`}</span>
                            </span>
                        </li>
                    ))}
                </ul>
                : null}
        </div>
    );
}
