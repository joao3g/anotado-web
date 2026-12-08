import { formatMoney, formatShare, PAYMENT_METHOD_MAP } from '../../utils';
import type { PaymentMethod } from '../../api/types/expense';

type Method = typeof PaymentMethod[keyof typeof PaymentMethod];

type PaymentMethodBarProps = {
    data: { paymentMethod: Method, value: number }[] // value in integer cents
    title: string
    description?: string
}

// Same color for a method in every month (not by rank). Neutral: these colors mean nothing,
// red is kept for "expense" and green for "income".
const METHOD_ORDER: Method[] = ["DEBIT", "CREDIT", "VOUCHER"];
const METHOD_COLOR: Record<Method, string> = { DEBIT: "bg-chart-1", CREDIT: "bg-chart-2", VOUCHER: "bg-chart-3" };

// Three parts read better as one bar than as a pie. Every value is also written below, so color is never needed.
export function PaymentMethodBar(props: PaymentMethodBarProps) {
    const parts = METHOD_ORDER
        .map(method => ({ method, value: props.data.filter(item => item.paymentMethod === method).reduce((acc, item) => acc + item.value, 0) }))
        .filter(part => part.value > 0);
    const total = parts.reduce((acc, part) => acc + part.value, 0);

    return (
        <div className="flex flex-col gap-4 w-full">
            <div className="flex flex-col">
                <span className="text-lg font-[700]">{props.title}</span>
                {props.description ? <span className="text-xs text-neutral-600">{props.description}</span> : null}
            </div>

            {/* The list below says the same in text. min-w-1: a tiny part (0,3%) stays visible. */}
            <div className="flex gap-0.5 h-3 w-full rounded-full overflow-hidden" aria-hidden="true">
                {parts.map(part => (
                    <div key={part.method} className={`${METHOD_COLOR[part.method]} min-w-1`} style={{ width: `${part.value * 100 / total}%` }} />
                ))}
            </div>

            <ul className="flex flex-col gap-2 w-full">
                {parts.map(part => (
                    <li key={part.method} className="flex justify-between items-center gap-3">
                        <span className="flex items-center gap-2 text-xs">
                            <span className={`size-3 rounded-full shrink-0 ${METHOD_COLOR[part.method]}`} aria-hidden="true" />
                            {PAYMENT_METHOD_MAP[part.method]}
                        </span>
                        <span className="text-xs font-semibold whitespace-nowrap tabular-nums">
                            {formatMoney(String(part.value))}
                            <span className="font-[400] text-neutral-600">{` · ${formatShare(part.value, total)}`}</span>
                        </span>
                    </li>
                ))}
            </ul>
        </div>
    );
}
