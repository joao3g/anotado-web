import { useState } from "react";
import { isAxiosError } from "axios";
import { Select } from "../Input";
import { Button } from "../Button";
import { Modal } from "./Modal";
import { useToast } from "../../hooks/useToast";
import { useDate } from "../../hooks/useDate";
import type { Income } from "../../api/types/income";
import { duplicateIncomes } from "../../api/services/income.service";
import { amountToCents, formatMoney, monthOfDateString, monthTitle, monthValue } from "../../utils";

type DuplicateIncomesModalProps = {
    incomes: Income[]
    // Set when copying a whole month into an empty one: the target is fixed.
    // Not set (one income): the person picks it, starting on the month after the income's.
    targetMonth?: string // "YYYY-MM-01"
    onClose: () => void
    onSuccess: () => void // Also called when the target month turned out to have incomes, to reload the list
}

// Confirmation before anything is created: what is copied, how much, and into which month.
export function DuplicateIncomesModal(props: DuplicateIncomesModalProps) {
    const { currentDate, setCurrentDate } = useDate();
    const { addToast } = useToast();

    const [baseYear, baseMonth] = [Number(props.incomes[0].date.slice(0, 4)), Number(props.incomes[0].date.slice(5, 7)) - 1];
    const [date, setDate] = useState(props.targetMonth ?? monthValue(baseYear, baseMonth + 1));
    // The income's month and 12 months before and after it.
    const [monthOptions] = useState(() => Array.from({ length: 25 }, (_, index) => monthValue(baseYear, baseMonth - 12 + index)));

    // True while the request runs: the buttons are disabled, so a double tap can't duplicate twice.
    const [saving, setSaving] = useState(false);

    const single = props.incomes.length === 1;
    const totalCents = props.incomes.reduce((acc, income) => acc + amountToCents(income.amount), 0);

    async function confirm(event: React.FormEvent) {
        event.preventDefault();
        if (saving) return;
        setSaving(true);

        try {
            await duplicateIncomes({
                ids: props.incomes.map(income => income.id),
                date,
                onlyIfEmpty: props.targetMonth !== undefined
            });

            const message = single ? "Entrada duplicada" : `${props.incomes.length} entradas copiadas`;
            const savedMonth = monthOfDateString(date);
            if (savedMonth.getFullYear() === currentDate.getFullYear() && savedMonth.getMonth() === currentDate.getMonth()) {
                addToast(`${message}.`, "success");
            } else {
                addToast(`${message} em ${monthTitle(date)}.`, "success", { label: "Ver mês", onClick: () => setCurrentDate(savedMonth) });
            }

            props.onSuccess();
        } catch (error) {
            if (isAxiosError(error) && error.response?.status === 409) {
                addToast(`${monthTitle(date)} já tem entradas. Nada foi copiado.`, "info");
                props.onSuccess();
            } else {
                addToast("Erro ao duplicar!", "error");
                setSaving(false);
            }
        }
    }

    return (
        <Modal
            size="md"
            title={single ? "Duplicar entrada" : "Copiar entradas do mês anterior"}
            description={single
                ? "Confira antes de criar a cópia."
                : `${props.incomes.length} entradas serão criadas em ${monthTitle(date)}. Confira antes de confirmar.`}
            onClose={() => { if (!saving) props.onClose(); }}
            onSubmit={confirm}
            focusFirstField={false}
        >
            <ul className="flex flex-col border-1 border-slate-200 rounded-2xl">
                {props.incomes.map(income => (
                    <li key={income.id} className="flex items-center gap-3 py-2 px-4 border-b-1 border-slate-200 last:border-b-0">
                        <span className="flex-1 min-w-0 text-sm break-words">{income.title}</span>
                        <span className="text-sm text-green-700 font-[600] whitespace-nowrap tabular-nums">+{formatMoney(String(amountToCents(income.amount)))}</span>
                    </li>
                ))}
            </ul>

            {single ?
                <div className="flex">
                    <Select
                        label="Duplicar para o mês"
                        options={monthOptions.map(value => ({ value, title: monthTitle(value), selected: value === date }))}
                        onChange={(e) => { setDate(e.target.value) }}
                    />
                </div>
                :
                <div className="flex justify-between text-sm font-[600]">
                    <span>Total</span>
                    <span className="text-green-700 tabular-nums">+{formatMoney(String(totalCents))}</span>
                </div>
            }

            <div className="flex flex-row justify-end gap-x-3 mt-2">
                <div>
                    <Button variant="secondary" type="button" onClick={props.onClose} disabled={saving} autoFocusInModal>Cancelar</Button>
                </div>

                <div>
                    <Button variant="primary" type="submit" disabled={saving}>{saving ? "Duplicando..." : single ? "Duplicar" : "Copiar entradas"}</Button>
                </div>
            </div>
        </Modal>
    );
}
