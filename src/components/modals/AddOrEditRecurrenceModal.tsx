import { useEffect, useState } from "react";
import { Input, SegmentedControl, Select } from "../Input";
import { Button } from "../Button";
import { Modal } from "./Modal";
import { CreditCard, Infinity as InfinityIcon, ListOrdered, Ticket, TriangleAlert, Wallet } from "lucide-react";
import { Link } from "react-router";
import { listCategories } from "../../api/services/category.service";
import { listCards } from "../../api/services/card.service";
import { cardLabel, type Card } from "../../api/types/card";
import { createRecurrence, updateRecurrence } from "../../api/services/recurrence.service";
import { PaymentMethod } from "../../api/types/expense";
import type { Recurrence, RecurrenceUpdate } from "../../api/types/recurrence";
import { useToast } from "../../hooks/useToast";
import { FormAlert } from "../FormAlert";
import { PlanLink } from "../PlanLimitNote";
import { getPlanLimit } from "../../api/services/client";
import { queryClient } from "../../queryClient";
import { amountToCents, centsToAmountString, formatMoney, inputToCents, PAYMENT_METHOD_MAP } from "../../utils";

type AddOrEditRecurrenceModalProps = {
    onClose: () => void
    onSuccess: () => void
    data?: Recurrence
}

type FieldErrors = Partial<Record<"amount" | "title" | "installments" | "card" | "category", string>>;

// "15 de nov." (year only when not this year). UTC: the stored date is UTC midnight.
const shortDate = (isoDate: string) => {
    const date = new Date(isoDate);
    const sameYear = date.getUTCFullYear() === new Date().getFullYear();
    return date.toLocaleDateString("pt-BR", { day: "numeric", month: "short", ...(sameYear ? {} : { year: "numeric" }), timeZone: "UTC" });
};

const MIN_INSTALLMENTS = 2;
const MAX_INSTALLMENTS = 120;

export function AddOrEditRecurrenceModal(props: AddOrEditRecurrenceModalProps) {
    const isEdit = Boolean(props.data);

    // A new series starts as Débito, like a new expense.
    const [paymentMethod, setPaymentMethod] = useState<typeof PaymentMethod[keyof typeof PaymentMethod] | undefined>(props.data?.paymentMethod ?? "DEBIT");
    const [title, setTitle] = useState(props.data?.title || "");
    const [amountCents, setAmountCents] = useState(props.data ? amountToCents(props.data.amount) : 0);
    // "YYYY-MM-DD" string end to end: no Date object, so no time zone shift.
    const [startDate, setStartDate] = useState(props.data?.startDate.slice(0, 10) || new Date().toLocaleDateString("en-CA"));
    const [endsAfterCount, setEndsAfterCount] = useState(props.data ? props.data.totalInstallments !== null : true);
    const [installmentsInput, setInstallmentsInput] = useState(String(props.data?.totalInstallments ?? ""));
    // "" when the recurrence has no category (its category was deleted).
    const [categoryId, setCategoryId] = useState(props.data?.category?.id || "");
    const [categoryOptions, setCategoryOptions] = useState<{ value: string, title: string, selected?: boolean }[]>();
    // Only used for CREDIT, and only when creating: the card of a series is not editable (it would move invoice dates).
    const [cardId, setCardId] = useState("");
    const [cardOptions, setCardOptions] = useState<{ value: string, title: string }[]>();
    const [cards, setCards] = useState<Card[]>([]); // For the "Fecha dia X · vence dia Y" hint
    const [description, setDescription] = useState(props.data?.description || "");
    const [saving, setSaving] = useState(false);
    // 402: the plan allows no more active recurrences. The form stays open with what was typed.
    const [planLimitMessage, setPlanLimitMessage] = useState("");
    // Shown next to each field (red text, aria-invalid). A field's error clears when it changes.
    const [errors, setErrors] = useState<FieldErrors>({});
    const clearError = (field: keyof FieldErrors) => setErrors(current => ({ ...current, [field]: undefined }));

    const { addToast } = useToast();
    const selectedCard = paymentMethod === "CREDIT" ? cards.find(card => card.id === cardId) : undefined;

    // "Valor muda de R$ 349,90 para R$ 399,90 nas 8 parcelas futuras, a partir de 10 de jan. ..."
    // futureCount and nextDueDate come from the API: installments due after today (Brazil), the ones the edit changes.
    const amountChangeText = (() => {
        const data = props.data;
        if (!data || amountCents <= 0 || amountCents === amountToCents(data.amount)) return "";
        const change = `Valor muda de ${formatMoney(String(amountToCents(data.amount)))} para ${formatMoney(String(amountCents))}`;
        const endless = data.totalInstallments === null;
        if (data.futureCount === 0) return `${change} nas próximas parcelas. Parcelas já vencidas não mudam.`;
        const count = data.futureCount === 1 ? "na parcela futura" : `nas ${data.futureCount} parcelas futuras${endless ? " já criadas" : ""}`;
        const from = data.nextDueDate ? `, a partir de ${shortDate(data.nextDueDate)}` : "";
        return `${change} ${count}${from}${endless ? ", e nas próximas" : ""}. Parcelas já vencidas não mudam.`;
    })();

    const installments = Number(installmentsInput);
    const installmentsValid = Number.isInteger(installments) && installments >= MIN_INSTALLMENTS && installments <= MAX_INSTALLMENTS;

    function validate(): FieldErrors {
        const found: FieldErrors = {};
        if (amountCents <= 0) found.amount = "Informe o valor da parcela.";
        if (!title.trim()) found.title = "Informe a descrição.";
        if (!isEdit && endsAfterCount && !installmentsValid) found.installments = `Informe de ${MIN_INSTALLMENTS} a ${MAX_INSTALLMENTS} parcelas.`;
        // Every CREDIT series needs a card: its closing day decides each installment's invoice month.
        if (!isEdit && paymentMethod === "CREDIT" && !cardId) found.card = cardOptions?.length ? "Selecione um cartão." : "Cadastre um cartão na página Cartões.";
        // A new series needs a category. An existing one may stay "Sem categoria".
        if (!isEdit && !categoryId) found.category = "Selecione uma categoria.";
        return found;
    }

    async function save(event: React.FormEvent) {
        event.preventDefault(); // A <form>: no page reload
        if (saving) return;
        if (!paymentMethod) return addToast("Selecione a forma de pagamento.", "error");
        if (!startDate) return addToast("Informe a data da 1ª parcela.", "error");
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
                // Send only what changed, so untouched fields of future installments stay as they are.
                const changes: RecurrenceUpdate = { id: props.data.id };
                if (title.trim() !== props.data.title) changes.title = title.trim();
                if (description !== (props.data.description || "")) changes.description = description;
                if (amountCents !== amountToCents(props.data.amount)) changes.amount = centsToAmountString(amountCents);
                if (categoryId && categoryId !== props.data.category?.id) changes.category = categoryId;

                await updateRecurrence(changes);
                addToast("Recorrência editada. As parcelas futuras foram atualizadas.", "success");
            }
            else {
                await createRecurrence({
                    title: title.trim(),
                    description: description || undefined,
                    amount: centsToAmountString(amountCents),
                    startDate,
                    paymentMethod,
                    category: categoryId,
                    card: paymentMethod === "CREDIT" ? cardId : undefined,
                    totalInstallments: endsAfterCount ? installments : null
                });
                addToast("Recorrência criada.", "success");
            }

            props.onSuccess();
        } catch (error) {
            const planLimit = getPlanLimit(error);
            if (planLimit) {
                setPlanLimitMessage(planLimit.message);
                // Someone else may have added one meanwhile: show the real count.
                queryClient.invalidateQueries({ queryKey: ['plan'] });
                queryClient.invalidateQueries({ queryKey: ['recurrences'] });
            }
            else addToast(isEdit ? "Erro ao editar recorrência!" : "Erro ao criar recorrência!", "error");
        } finally {
            setSaving(false);
        }
    }

    useEffect(() => {
        async function updateCategoriesOptions() {
            try {
                const categories = await listCategories();
                if (categories.length > 0) {
                    setCategoryOptions(categories.map(category => ({
                        value: category.id,
                        title: category.title,
                        selected: category.id === props.data?.category?.id
                    })));
                }
            } catch {
                addToast("Erro ao buscar categorias!", "error");
            }
        }

        async function updateCardOptions() {
            try {
                const cards = await listCards();
                setCards(cards);
                setCardOptions(cards.map(card => ({ value: card.id, title: cardLabel(card) })));
            } catch {
                addToast("Erro ao buscar cartões!", "error");
            }
        }

        updateCategoriesOptions();
        if (!isEdit) updateCardOptions();
    // Runs once when the modal opens. addToast is a new function on every render, so listing it would reload the options after each toast.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    return (
        <Modal
            title={isEdit ? "Editar recorrência" : "Nova recorrência"}
            description={isEdit ?
                "As alterações valem apenas para as parcelas futuras."
                :
                <>Compras parceladas, aluguel, assinaturas. <br />Cada parcela vira uma despesa no mês do vencimento.</>
            }
            onClose={props.onClose}
            onSubmit={save}
            focusFirstField={!isEdit}
        >
            <Input
                type="text"
                inputMode="numeric"
                label="Valor da parcela (R$)"
                value={formatMoney(String(amountCents))}
                onChange={(e) => { setAmountCents(inputToCents(e.target.value)); clearError("amount"); }}
                error={errors.amount}
            />

            <Input
                type="text"
                label="Descrição"
                value={title}
                onChange={(e) => { setTitle(e.target.value); clearError("title"); }}
                placeholder="Ex.: Geladeira, Aluguel, Streaming"
                error={errors.title}
            />

            {isEdit && props.data ?
                // What cannot change, in one line (changing it would move invoice dates or the number of installments).
                <div className="flex flex-col gap-0.5 px-4 py-3 bg-neutral-100 rounded-3xl text-sm">
                    <span className="text-ink">
                        {[
                            PAYMENT_METHOD_MAP[props.data.paymentMethod],
                            ...(props.data.card ? [cardLabel(props.data.card)] : []),
                            props.data.totalInstallments === null ? "sem fim" : `${props.data.totalInstallments} parcelas`,
                            `desde ${shortDate(props.data.startDate)}`
                        ].join(" · ")}
                    </span>
                    <span className="text-xs text-neutral-600">Para mudar, cancele e crie de novo.</span>
                </div>
                :
                <>
                    <SegmentedControl
                        label="Forma de pagamento"
                        value={paymentMethod}
                        onChange={(value) => { setPaymentMethod(value); clearError("card"); }}
                        options={[
                            { value: "DEBIT", label: "Débito", icon: <Wallet size={16} /> },
                            { value: "CREDIT", label: "Crédito", icon: <CreditCard size={16} /> },
                            { value: "VOUCHER", label: "Vale", icon: <Ticket size={16} /> },
                        ]}
                    />

                    {paymentMethod === "CREDIT" ?
                        (cardOptions && cardOptions.length === 0 ?
                            <div className={`flex gap-2 items-center p-4 bg-orange-50 border-1 rounded-3xl text-orange-700 ${errors.card ? "border-red-600" : "border-orange-200"}`}>
                                <TriangleAlert size={18} className="shrink-0" aria-hidden="true" />
                                <span className="text-xs">
                                    Nenhum cartão cadastrado. Compras no crédito precisam de um cartão.{" "}
                                    <Link to="/cards" className="font-[600] underline">Cadastrar cartão</Link>
                                </span>
                            </div>
                            :
                            <div className="flex flex-col gap-1">
                                <Select
                                    label="Cartão"
                                    options={cardOptions}
                                    onChange={(e) => { setCardId(e.target.value); clearError("card"); }}
                                    error={errors.card}
                                    aria-describedby={selectedCard ? "recurrence-card-hint" : undefined}
                                />
                                {/* Only the card's days: the backend decides each invoice (same as the expense form). */}
                                {selectedCard ?
                                    <span id="recurrence-card-hint" className="text-xs text-neutral-600">
                                        {`Fecha dia ${selectedCard.closingDay} · vence dia ${selectedCard.dueDay}. Compras no dia do fechamento entram na fatura seguinte.`}
                                    </span>
                                    : null}
                            </div>
                        )
                        : null}

                    <Input
                        type="date"
                        label={paymentMethod === "CREDIT" ? "Data da compra" : "Data da 1ª parcela"}
                        value={startDate}
                        onChange={(e) => { setStartDate(e.target.value); }}
                    />

                    <SegmentedControl
                        label="Termina?"
                        value={endsAfterCount ? "COUNT" : "ENDLESS"}
                        onChange={(value) => { setEndsAfterCount(value === "COUNT"); clearError("installments"); }}
                        options={[
                            { value: "COUNT", label: "Após N parcelas", icon: <ListOrdered size={16} /> },
                            { value: "ENDLESS", label: "Sem fim", icon: <InfinityIcon size={16} /> },
                        ]}
                    />

                    {endsAfterCount ?
                        <Input
                            type="number"
                            label="Número de parcelas"
                            min={MIN_INSTALLMENTS}
                            max={MAX_INSTALLMENTS}
                            step={1}
                            value={installmentsInput}
                            onChange={(e) => { setInstallmentsInput(e.target.value); clearError("installments"); }}
                            placeholder="Ex.: 10"
                            error={errors.installments}
                        />
                        : null}
                </>
            }

            {/* New series: what it adds up to. Integer cents x installments: exact, no float. */}
            {!isEdit && amountCents > 0 ?
                <div className="px-4 py-3 bg-brand/5 border-1 border-brand/20 rounded-3xl text-sm text-brand">
                    {!endsAfterCount ?
                        `${formatMoney(String(amountCents))} por mês, sem data para terminar`
                        : installmentsValid ?
                            `${installments}x de ${formatMoney(String(amountCents))} = ${formatMoney(String(amountCents * installments))}`
                            : `Informe de ${MIN_INSTALLMENTS} a ${MAX_INSTALLMENTS} parcelas`
                    }
                </div>
                : null}

            {/* Edit: say what the new amount changes before saving (same "due after today" rule as the backend). */}
            {amountChangeText ?
                <div role="status" className="flex gap-2 items-center p-4 bg-orange-50 border-1 border-orange-200 rounded-3xl text-orange-700">
                    <TriangleAlert size={18} className="shrink-0" aria-hidden="true" />
                    <span className="text-xs">{amountChangeText}</span>
                </div>
                : null}

            <Select
                label="Categoria"
                options={categoryOptions}
                onChange={(e) => { setCategoryId(e.target.value); clearError("category"); }}
                error={errors.category}
            />

            <Input
                type="text"
                label="Anotação (opcional)"
                value={description}
                onChange={(e) => { setDescription(e.target.value); }}
                placeholder="Adicione uma anotação..."
            />

            {/* Next to the buttons, so it is seen right after tapping "Salvar". */}
            {planLimitMessage ? <FormAlert variant="warning" title="Limite do plano Grátis">{planLimitMessage} <PlanLink onClick={props.onClose} /></FormAlert> : null}

            <div className="flex flex-row justify-end gap-x-3 mt-2">
                <div>
                    <Button variant="secondary" type="button" onClick={props.onClose}>Cancelar</Button>
                </div>
                <div>
                    <Button variant="primary" type="submit" disabled={saving}>{saving ? "Salvando..." : isEdit ? "Salvar alterações" : "Salvar recorrência"}</Button>
                </div>
            </div>
        </Modal>
    );
}
