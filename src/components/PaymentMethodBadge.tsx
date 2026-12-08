import { CreditCard, Ticket, Wallet } from "lucide-react";
import { PAYMENT_METHOD_MAP } from "../utils";
import { cardLabel } from "../api/types/card";
import type { ExpenseCard, PaymentMethod } from "../api/types/expense";

type PaymentMethodBadgeProps = {
    paymentMethod: typeof PaymentMethod[keyof typeof PaymentMethod]
    card?: ExpenseCard | null // Set only for CREDIT
}

// Payment method badge: neutral (icon + text, outline). Color carries no meaning here, and colored badges
// clashed with the category colors. For CREDIT the pill names the card ("Nubank •••• 4821") instead of the
// word "Crédito" (the card icon says it), so every table row stays one line tall. The closing / due days
// show in a popup on hover, or on focus (tap / Tab).
export function PaymentMethodBadge(props: PaymentMethodBadgeProps) {
    const icon = props.paymentMethod === "CREDIT" ?
        <CreditCard size={14} /> : props.paymentMethod === "DEBIT" ?
            <Wallet size={14} /> :
            <Ticket size={14} />;

    return (
        <div
            className={`relative inline-block max-w-full group ${props.card ? "cursor-default" : ""}`}
            tabIndex={props.card ? 0 : undefined}
            title={props.card ? cardLabel(props.card) : undefined}
        >
            <span className="inline-flex items-center gap-1.5 h-6 px-2 max-w-44 rounded-full border-1 border-slate-200 bg-white text-xs font-[500] text-neutral-700 whitespace-nowrap">
                <span className="shrink-0" aria-hidden="true">{icon}</span>
                {props.card ?
                    <>
                        <span className="sr-only">Crédito, </span>
                        {/* Only the name is cut ("Cartão Itaú Pers…"); the last 4 digits never are, so similar names stay apart. */}
                        <span className="truncate min-w-0">{props.card.title}</span>
                        {props.card.lastFourDigits ? <span className="shrink-0 tabular-nums">{`•••• ${props.card.lastFourDigits}`}</span> : null}
                    </>
                    : PAYMENT_METHOD_MAP[props.paymentMethod]}
            </span>

            {props.card ?
                <div aria-hidden="true" className="absolute bottom-full left-0 mb-2 z-50 hidden group-hover:flex group-focus:flex flex-col w-max px-3 py-2 bg-white border-1 border-slate-200 rounded-xl shadow-lg">
                    <div className="flex items-center gap-1.5">
                        <span className="size-2.5 rounded-full shrink-0" style={{ backgroundColor: `#${props.card.color}` }} />
                        <span className="text-xs font-[600] text-ink">{cardLabel(props.card)}</span>
                    </div>
                    <span className="text-[11px] text-neutral-600">Fecha dia {props.card.closingDay} · vence dia {props.card.dueDay}</span>
                </div>
                : null}
        </div>
    );
}
