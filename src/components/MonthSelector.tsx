import { ChevronLeft, ChevronRight, Undo2 } from "lucide-react";
import { useDate } from "../hooks/useDate";
import { isCurrentMonth } from "../utils";

// Day 13: adding or removing a month from the 31st would skip a month (31 Jan + 1 month = 3 Mar).
function shiftMonth(date: Date, months: number) {
    return new Date(date.getFullYear(), date.getMonth() + months, 13);
}

// "‹ Dezembro de 2026 ›": the selected month (the "período" used by every monthly view).
// Used in the sidebar (desktop) and the phone top bar. 44px arrow buttons.
export function MonthSelector() {
    const { currentDate, setCurrentDate } = useDate();

    const monthLabel = currentDate.toLocaleDateString("pt-BR", { month: "long", year: "numeric" });

    const arrowClass = "flex items-center justify-center size-11 shrink-0 rounded-full text-neutral-600 hover:bg-neutral-100 hover:text-ink cursor-pointer focus-visible:outline-2 focus-visible:outline-brand";

    return (
        <div className="flex items-center justify-between gap-1 w-full">
            <button type="button" aria-label="Mês anterior" className={arrowClass} onClick={() => setCurrentDate(shiftMonth(currentDate, -1))}>
                <ChevronLeft size={18} />
            </button>

            {/* aria-live: screen readers hear the new month after each arrow press. */}
            <span aria-live="polite" className="text-sm font-[600] text-ink whitespace-nowrap">
                {monthLabel[0].toUpperCase() + monthLabel.slice(1)}
            </span>

            <button type="button" aria-label="Próximo mês" className={arrowClass} onClick={() => setCurrentDate(shiftMonth(currentDate, 1))}>
                <ChevronRight size={18} />
            </button>
        </div>
    );
}

// Shown only when another month is selected: one tap back to today's month.
export function BackToCurrentMonth(props: { className?: string }) {
    const { currentDate, setCurrentDate } = useDate();

    if (isCurrentMonth(currentDate)) return null;

    return (
        <button
            type="button"
            className={`inline-flex items-center justify-center gap-2 h-11 md:h-9 px-3 rounded-full text-sm font-[500] text-brand hover:bg-brand/10 cursor-pointer focus-visible:outline-2 focus-visible:outline-brand ${props.className ?? ""}`}
            onClick={() => setCurrentDate(new Date())}
        >
            <Undo2 size={16} />
            Voltar para o mês atual
        </button>
    );
}
