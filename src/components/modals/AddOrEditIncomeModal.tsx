import { useState } from "react";
import { Input, Select } from "../Input";
import { Button } from "../Button";
import { Modal } from "./Modal";
import { useToast } from "../../hooks/useToast";
import { useDate } from "../../hooks/useDate";
import type { Income } from "../../api/types/income";
import { createIncome, updateIncome } from "../../api/services/income.service";
import { amountToCents, centsToAmountString, formatMoney, inputToCents, monthOfDateString } from "../../utils";
import { TriangleAlert } from "lucide-react";

type AddOrEditIncomeModalProps = {
    onClose: () => void
    onSuccess: () => void
    data?: Income
}

// "YYYY-MM-01" for a year and a 0-based month, built as a string: no Date, so Brazil (UTC-3) never shifts it.
function monthValue(year: number, monthIndex: number) {
    const normalizedYear = year + Math.floor(monthIndex / 12);
    const normalizedMonth = ((monthIndex % 12) + 12) % 12;
    return `${normalizedYear}-${String(normalizedMonth + 1).padStart(2, "0")}-01`;
}

// "novembro de 2026". UTC on both sides, so the label is the same month as the value.
function monthTitle(value: string) {
    const [year, month] = value.split("-").map(Number);
    return new Date(Date.UTC(year, month - 1, 1)).toLocaleDateString("pt-BR", { month: "long", year: "numeric", timeZone: "UTC" });
}

export function AddOrEditIncomeModal(props: AddOrEditIncomeModalProps) {
    const { currentDate, setCurrentDate } = useDate();

    const [title, setTitle] = useState(props.data?.title || "");
    // Integer cents: no float math in the form.
    const [amountCents, setAmountCents] = useState(props.data ? amountToCents(props.data.amount) : 0);
    // An income belongs to a month (the backend stores day 1). A full date field defaulting to today
    // sent an income added while viewing November into December. Now: the month on screen, or the income's own month.
    const [date, setDate] = useState(props.data?.date
        ? `${props.data.date.slice(0, 7)}-01`
        : monthValue(currentDate.getFullYear(), currentDate.getMonth()));
    // 12 months before and after the starting month.
    const [baseYear, baseMonth] = [Number(date.slice(0, 4)), Number(date.slice(5, 7)) - 1];
    const [monthOptions] = useState(() => Array.from({ length: 25 }, (_, index) => monthValue(baseYear, baseMonth - 12 + index)));

    // True while the request runs: the button is disabled, so a double tap can't create the income twice.
    const [saving, setSaving] = useState(false);
    // Shown next to each field (red text, aria-invalid). A field's error clears when it changes.
    const [errors, setErrors] = useState<{ title?: string, amount?: string }>({});
    // Editing into another month: said before saving (money moves between months).
    const originalMonth = props.data ? `${props.data.date.slice(0, 7)}-01` : undefined;
    const movesMonth = originalMonth !== undefined && date !== originalMonth;

    const { addToast } = useToast();

    async function insertOrUpdateIncome(event: React.FormEvent) {
        event.preventDefault(); // A <form>: no page reload
        if (saving) return;

        const found = {
            amount: amountCents <= 0 ? "Informe um valor maior que zero." : undefined,
            title: !title.trim() ? "Informe uma descrição." : undefined,
        };
        setErrors(found);
        if (found.amount || found.title) {
            // Focus the first field with a problem, after React draws the errors.
            requestAnimationFrame(() => document.querySelector<HTMLElement>("[role=dialog] [aria-invalid=true]")?.focus());
            return;
        }

        setSaving(true);

        try {
            const data = {
                title: title.trim(),
                // The API takes a JSON number: "150.00" -> 150. The backend rejects anything with more than 2 decimals.
                amount: Number(centsToAmountString(amountCents)),
                date
            };

            if (props.data) await updateIncome({ id: props.data.id, ...data });
            else await createIncome(data);

            // Saved into a month that is not on screen: it would seem to vanish, so say where it went.
            const savedMonth = monthOfDateString(date);
            if (savedMonth.getFullYear() === currentDate.getFullYear() && savedMonth.getMonth() === currentDate.getMonth()) {
                addToast(props.data ? "Entrada editada." : "Entrada adicionada.", "success");
            } else {
                addToast(`Entrada salva em ${monthTitle(date)}.`, "success", { label: "Ver mês", onClick: () => setCurrentDate(savedMonth) });
            }

            props.onSuccess();
        } catch {
            if (props.data) addToast("Erro ao editar entrada!", "error");
            else addToast("Erro ao inserir entrada!", "error");
        } finally {
            setSaving(false);
        }
    }

    return (
        <Modal title={props.data ? "Editar entrada" : "Nova entrada"} description="Descubra de onde seu dinheiro vem — Salários, trabalhos autônomos, dividendos e mais." onClose={props.onClose} onSubmit={insertOrUpdateIncome} focusFirstField={!props.data}>
            <Input
                type="text"
                label="Valor (R$)"
                inputMode="numeric"
                value={formatMoney(String(amountCents))}
                onChange={(e) => { setAmountCents(inputToCents(e.target.value)); setErrors(current => ({ ...current, amount: undefined })); }}
                error={errors.amount}
            />

            <div className="flex flex-col sm:flex-row gap-4 sm:gap-6">
                <Input
                    type="text"
                    label="Descrição"
                    value={title}
                    onChange={(e) => { setTitle(e.target.value); setErrors(current => ({ ...current, title: undefined })); }}
                    placeholder="Ex.: Salário"
                    error={errors.title}
                />

                <Select
                    label="Mês"
                    options={monthOptions.map(value => ({ value, title: monthTitle(value), selected: value === date }))}
                    onChange={(e) => { setDate(e.target.value) }}
                />
            </div>

            {movesMonth && originalMonth ?
                <div role="status" className="flex gap-2 items-center p-4 bg-orange-50 border-1 border-orange-200 rounded-3xl text-orange-700">
                    <TriangleAlert size={18} className="shrink-0" aria-hidden="true" />
                    <span className="text-xs">{`Esta entrada sai de ${monthTitle(originalMonth)} e passa para ${monthTitle(date)}.`}</span>
                </div>
                : null}

            <div className="flex flex-row justify-end gap-x-3 mt-2">
                <div>
                    <Button variant="secondary" type="button" onClick={props.onClose}>Cancelar</Button>
                </div>

                <div>
                    <Button variant="primary" type="submit" disabled={saving}>{saving ? "Salvando..." : "Salvar entrada"}</Button>
                </div>
            </div>
        </Modal>
    );
}