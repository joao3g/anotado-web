import { useState } from "react";
import { Input } from "../Input";
import { Button } from "../Button";
import { Modal } from "./Modal";
import { Info, TriangleAlert } from "lucide-react";
import { useToast } from "../../hooks/useToast";
import { createCard, updateCard } from "../../api/services/card.service";
import { cardLabel, type Card } from "../../api/types/card";
import { ColorPicker } from "../ColorPicker";
import { FormAlert } from "../FormAlert";
import { PlanLink } from "../PlanLimitNote";
import { getPlanLimit } from "../../api/services/client";
import { queryClient } from "../../queryClient";

type FieldErrors = Partial<Record<"title" | "lastFourDigits" | "closingDay" | "dueDay" | "color", string>>;

type AddOrEditCardModalProps = {
    onClose: () => void
    onSuccess: (recalculatedExpenses: number) => void
    data?: Card
}

export function AddOrEditCardModal(props: AddOrEditCardModalProps) {

    const [title, setTitle] = useState(props.data?.title || "");
    // Strings: "0123" keeps its leading zero, and the day inputs can be empty while typing.
    const [lastFourDigits, setLastFourDigits] = useState(props.data?.lastFourDigits || "");
    const [closingDay, setClosingDay] = useState(props.data ? String(props.data.closingDay) : "");
    const [dueDay, setDueDay] = useState(props.data ? String(props.data.dueDay) : "");
    const [color, setColor] = useState(props.data?.color || "");

    const { addToast } = useToast();

    const closingDayNumber = Number(closingDay);
    const dueDayNumber = Number(dueDay);
    const daysChanged = props.data !== undefined && (
        (closingDay !== "" && closingDayNumber !== props.data.closingDay) ||
        (dueDay !== "" && dueDayNumber !== props.data.dueDay)
    );

    // Shown under each field (red text, aria-invalid). A field's error clears when it changes.
    const [errors, setErrors] = useState<FieldErrors>({});
    const clearError = (field: keyof FieldErrors) => setErrors(current => ({ ...current, [field]: undefined }));

    const closingValid = closingDay !== "" && Number.isInteger(closingDayNumber) && closingDayNumber >= 1 && closingDayNumber <= 27;
    // 1..28: the due day must exist in every month.
    const dueValid = dueDay !== "" && Number.isInteger(dueDayNumber) && dueDayNumber >= 1 && dueDayNumber <= 28;

    function validate(): FieldErrors {
        const found: FieldErrors = {};
        if (!title.trim()) found.title = "Informe o nome do cartão.";
        if (lastFourDigits && !/^\d{4}$/.test(lastFourDigits)) found.lastFourDigits = "Digite os 4 números ou deixe em branco.";
        if (!closingValid) found.closingDay = "Use um dia de 1 a 27.";
        if (!dueValid) found.dueDay = "Use um dia de 1 a 28.";
        if (!color) found.color = "Escolha uma cor.";
        return found;
    }

    // The invoice rule in words, for the days typed (same rule as the backend's calculateNextInvoiceDate).
    const ruleText = closingValid && dueValid
        ? `A fatura fecha dia ${closingDayNumber} e vence dia ${dueDayNumber} ${dueDayNumber > closingDayNumber ? "do mesmo mês" : "do mês seguinte"}. Compras a partir do dia ${closingDayNumber} vão para a fatura seguinte.`
        : "";

    // True while the request runs: the button is disabled, so a double tap can't create the card twice.
    const [saving, setSaving] = useState(false);
    // 402: the plan allows no more cards. The form stays open with what was typed.
    const [planLimitMessage, setPlanLimitMessage] = useState("");

    async function insertOrUpdateCard(event: React.FormEvent) {
        event.preventDefault(); // A <form>: no page reload
        if (saving) return;
        const found = validate();
        setErrors(found);
        if (Object.values(found).some(Boolean)) {
            // Focus the first field with a problem, after React draws the errors.
            requestAnimationFrame(() => document.querySelector<HTMLElement>("[role=dialog] [aria-invalid=true]")?.focus());
            return;
        }

        setSaving(true);
        setPlanLimitMessage("");

        try {
            if (props.data) {
                // "" clears the digits on the backend.
                const result = await updateCard({ id: props.data.id, title: title.trim(), lastFourDigits, color, closingDay: closingDayNumber, dueDay: dueDayNumber });
                const count = result.recalculatedExpenses;
                addToast(
                    count > 0
                        ? `Cartão salvo. ${count === 1 ? "1 despesa com vencimento futuro foi recalculada." : `${count} despesas com vencimento futuro foram recalculadas.`}`
                        : "Cartão salvo.",
                    "success"
                );
                props.onSuccess(result.recalculatedExpenses);
            }
            else {
                await createCard({ title: title.trim(), lastFourDigits: lastFourDigits || undefined, color, closingDay: closingDayNumber, dueDay: dueDayNumber });
                addToast("Cartão salvo.", "success");
                props.onSuccess(0);
            }
        } catch (error) {
            const planLimit = getPlanLimit(error);
            if (planLimit) {
                setPlanLimitMessage(planLimit.message);
                // Someone else may have added a card meanwhile: show the real count.
                queryClient.invalidateQueries({ queryKey: ['plan'] });
                queryClient.invalidateQueries({ queryKey: ['cards'] });
            }
            else addToast("Não foi possível salvar o cartão. Tente novamente.", "error");
        } finally {
            setSaving(false);
        }
    }

    return (
        <Modal
            title={props.data ? "Editar cartão" : "Novo cartão"}
            description={props.data ? cardLabel(props.data) : "Use o nome que a família reconhece."}
            onClose={props.onClose}
            onSubmit={insertOrUpdateCard}
            focusFirstField={!props.data}
        >
            <Input
                type="text"
                label="Nome"
                value={title}
                onChange={(e) => { setTitle(e.target.value); clearError("title"); }}
                placeholder="Ex.: Nubank"
                maxLength={50}
                error={errors.title}
            />

            <div className="flex flex-col gap-1">
                <Input
                    type="text"
                    label="Últimos 4 dígitos (opcional)"
                    inputMode="numeric"
                    maxLength={4}
                    value={lastFourDigits}
                    onChange={(e) => { setLastFourDigits(e.target.value.replace(/\D/g, "").slice(0, 4)); clearError("lastFourDigits"); }}
                    placeholder="Ex.: 1234"
                    aria-describedby="card-digits-hint"
                    error={errors.lastFourDigits}
                />
                {/* Card data safety: only the last 4 digits ever exist in the app. */}
                <span id="card-digits-hint" className="text-xs text-neutral-600">Só os 4 últimos. Nunca o número completo.</span>
            </div>

            <div className="flex flex-col gap-2">
                <div className="flex flex-row gap-4">
                    <div className="flex flex-col gap-1 flex-1 min-w-0">
                        <Input
                            type="text"
                            label="Fecha dia"
                            inputMode="numeric"
                            maxLength={2}
                            value={closingDay}
                            onChange={(e) => { setClosingDay(e.target.value.replace(/\D/g, "").slice(0, 2)); clearError("closingDay"); }}
                            placeholder="1 a 27"
                            aria-describedby={props.data ? "card-closing-before" : undefined}
                            error={errors.closingDay}
                        />
                        {props.data ? <span id="card-closing-before" className="text-xs text-neutral-600">{`Antes: dia ${props.data.closingDay}`}</span> : null}
                    </div>
                    <div className="flex flex-col gap-1 flex-1 min-w-0">
                        <Input
                            type="text"
                            label="Vence dia"
                            inputMode="numeric"
                            maxLength={2}
                            value={dueDay}
                            onChange={(e) => { setDueDay(e.target.value.replace(/\D/g, "").slice(0, 2)); clearError("dueDay"); }}
                            placeholder="1 a 28"
                            aria-describedby={props.data ? "card-due-before" : undefined}
                            error={errors.dueDay}
                        />
                        {props.data ? <span id="card-due-before" className="text-xs text-neutral-600">{`Antes: dia ${props.data.dueDay}`}</span> : null}
                    </div>
                </div>

                {ruleText ?
                    <div className="flex gap-2 items-start px-4 py-3 bg-neutral-100 rounded-3xl text-xs text-neutral-600">
                        <Info size={14} className="shrink-0 mt-0.5" aria-hidden="true" />
                        <span>{ruleText}</span>
                    </div>
                    : null}
            </div>

            <ColorPicker value={color} onChange={(value) => { setColor(value); clearError("color"); }} error={errors.color} />

            {/* Never change dates silently: say it before saving, and the button says it too. */}
            {daysChanged ?
                <div role="status" className="flex gap-2 items-start p-4 bg-orange-50 border-1 border-orange-200 rounded-3xl text-orange-700">
                    <TriangleAlert size={18} className="shrink-0 mt-0.5" aria-hidden="true" />
                    <div className="flex flex-col gap-0.5">
                        <span className="text-sm font-[600]">Vencimentos futuros vão mudar</span>
                        <span className="text-xs">As compras deste cartão que vencem depois de hoje vão para as novas datas. Compras já vencidas não mudam.</span>
                    </div>
                </div>
                : null}

            {/* Next to the buttons, so it is seen right after tapping "Salvar". */}
            {planLimitMessage ? <FormAlert variant="warning" title="Limite do plano Grátis">{planLimitMessage} <PlanLink onClick={props.onClose} /></FormAlert> : null}

            <div className="flex flex-row justify-end gap-x-3 mt-2">
                <div>
                    <Button
                        variant="secondary"
                        type="button"
                        onClick={props.onClose}
                    >Cancelar</Button>
                </div>

                <div>
                    <Button
                        variant="primary"
                        type="submit"
                        disabled={saving}
                    >{saving ? "Salvando..." : daysChanged ? "Salvar e recalcular" : "Salvar cartão"}</Button>
                </div>
            </div>
        </Modal>
    );
}
